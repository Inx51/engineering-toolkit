# Built-overlay policies: `conftest test --combine --policy policy <built.yaml>` per overlay (K8S-50).
# Input: every document of the built output as {path, contents}. A pod template may loosen a K8S-40 rule
# with the annotation `toolkit.k8s/loosen-<rule>: "<reason>"`; an empty reason doesn't count (K8S-41).
package main

import rego.v1

workload_kinds := {"Deployment", "StatefulSet", "DaemonSet", "Job"}

workloads contains doc if {
	some item in input
	doc := item.contents
	doc.kind in workload_kinds
}

name(doc) := sprintf("%s/%s", [doc.kind, doc.metadata.name])

pod(doc) := doc.spec.template

loosened(doc, rule) if {
	reason := pod(doc).metadata.annotations[sprintf("toolkit.k8s/loosen-%s", [rule])]
	trim_space(reason) != ""
}

# K8S-04, DLV-03: images by digest only.
deny contains msg if {
	some doc in workloads
	some container in pod(doc).spec.containers
	not contains(container.image, "@sha256:")
	msg := sprintf("K8S-04: %s container %q uses image %q; set it by digest in the overlay's images entry", [name(doc), container.name, container.image])
}

# K8S-21: no Secret with values in the repo.
deny contains msg if {
	some item in input
	item.contents.kind == "Secret"
	values := object.union(object.get(item.contents, "data", {}), object.get(item.contents, "stringData", {}))
	count(values) > 0
	msg := sprintf("K8S-21: Secret %q carries values; reference it by name and provide it through the project's secret mechanism", [item.contents.metadata.name])
}

seccomp_runtime_default(doc) if pod(doc).spec.securityContext.seccompProfile.type == "RuntimeDefault"

seccomp_runtime_default(doc) if {
	every container in pod(doc).spec.containers {
		container.securityContext.seccompProfile.type == "RuntimeDefault"
	}
}

# K8S-40: seccomp RuntimeDefault.
deny contains msg if {
	some doc in workloads
	not seccomp_runtime_default(doc)
	not loosened(doc, "seccomp")
	msg := sprintf("K8S-40: %s has no seccompProfile RuntimeDefault (loosen with toolkit.k8s/loosen-seccomp and a reason)", [name(doc)])
}

drops_all(container) if "ALL" in container.securityContext.capabilities.drop

# K8S-40: every capability dropped.
deny contains msg if {
	some doc in workloads
	some container in pod(doc).spec.containers
	not drops_all(container)
	not loosened(doc, "capabilities")
	msg := sprintf("K8S-40: %s container %q doesn't drop ALL capabilities (loosen with toolkit.k8s/loosen-capabilities and a reason)", [name(doc), container.name])
}

# K8S-40: the service account token is not mounted unless the Host needs it.
deny contains msg if {
	some doc in workloads
	pod(doc).spec.automountServiceAccountToken != false
	not loosened(doc, "automount-token")
	msg := sprintf("K8S-40: %s must set automountServiceAccountToken: false (loosen with toolkit.k8s/loosen-automount-token and a reason)", [name(doc)])
}

deny contains msg if {
	some doc in workloads
	not "automountServiceAccountToken" in object.keys(pod(doc).spec)
	not loosened(doc, "automount-token")
	msg := sprintf("K8S-40: %s must set automountServiceAccountToken: false (loosen with toolkit.k8s/loosen-automount-token and a reason)", [name(doc)])
}

# K8S-40: one dedicated ServiceAccount per Host (kube-linter catches an explicit "default"; this, a missing one).
deny contains msg if {
	some doc in workloads
	object.get(pod(doc).spec, "serviceAccountName", "default") == "default"
	msg := sprintf("K8S-40: %s names no dedicated ServiceAccount (serviceAccountName)", [name(doc)])
}

# K8S-30, OBS-08: liveness on /alive, readiness on /health.
probe_paths := {"livenessProbe": "/alive", "readinessProbe": "/health"}

deny contains msg if {
	some doc in workloads
	doc.kind != "Job"
	some container in pod(doc).spec.containers
	some probe, path in probe_paths
	object.get(container, [probe, "httpGet", "path"], "") != path
	not loosened(doc, "probes")
	msg := sprintf("K8S-30: %s container %q needs a %s on %s", [name(doc), container.name, probe, path])
}

selects(policy, doc) if {
	labels := object.get(pod(doc), ["metadata", "labels"], {})
	every key, value in object.get(policy.spec, ["podSelector", "matchLabels"], {}) {
		labels[key] == value
	}
	count(object.get(policy.spec, ["podSelector", "matchLabels"], {})) > 0
}

# K8S-40: each Host ships a NetworkPolicy that selects its pods (the namespace default-deny lives elsewhere).
deny contains msg if {
	some doc in workloads
	doc.kind != "Job"
	policies := [item.contents | some item in input; item.contents.kind == "NetworkPolicy"]
	not any_selects(policies, doc)
	msg := sprintf("K8S-40: %s has no NetworkPolicy selecting its pods; add the Host's allow policy to base", [name(doc)])
}

any_selects(policies, doc) if {
	some policy in policies
	selects(policy, doc)
}
