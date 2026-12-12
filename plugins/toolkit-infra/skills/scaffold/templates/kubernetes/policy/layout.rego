# Source-layout policies: `conftest test --combine --namespace layout --policy policy $(git ls-files '*.yaml' '*.yml')`
# from the repo root (leave out dot-folders and policy/). Input: every document of every file as {path, contents}.
package layout

import rego.v1

host_path := `^[^/]+/(base|components/[^/]+|overlays/[^/]+)/[^/]+\.ya?ml$`

in_base(item) if regex.match(`^[^/]+/base/`, item.path)

in_overlay(item) if regex.match(`^[^/]+/overlays/[^/]+/`, item.path)

kustomization(item) if regex.match(`(^|/)kustomization\.ya?ml$`, item.path)

# K8S-02: one folder per Host with base/, components/<name>/ and overlays/<env>/ only.
deny contains msg if {
	some item in input
	not regex.match(host_path, item.path)
	msg := sprintf("K8S-02: %s is outside <host>/{base,components/<name>,overlays/<env>}", [item.path])
}

# K8S-11: base never sets a namespace, in its kustomization or on a resource.
deny contains msg if {
	some item in input
	in_base(item)
	kustomization(item)
	item.contents.namespace
	msg := sprintf("K8S-11: %s sets a namespace; only overlays do", [item.path])
}

deny contains msg if {
	some item in input
	in_base(item)
	not kustomization(item)
	item.contents.metadata.namespace
	msg := sprintf("K8S-11: %s sets metadata.namespace; only overlays do", [item.path])
}

# K8S-11: every overlay sets its namespace.
deny contains msg if {
	some item in input
	in_overlay(item)
	kustomization(item)
	not item.contents.namespace
	msg := sprintf("K8S-11: %s sets no namespace", [item.path])
}

# K8S-04: the image lives only in the overlay's images entry, by digest.
deny contains msg if {
	some item in input
	in_base(item)
	kustomization(item)
	item.contents.images
	msg := sprintf("K8S-04: %s sets images; only overlays do, by digest", [item.path])
}

deny contains msg if {
	some item in input
	in_base(item)
	some container in object.get(item.contents, ["spec", "template", "spec", "containers"], [])
	regex.match(`[:@/]`, container.image)
	msg := sprintf("K8S-04: %s names image %q; base uses the bare name the overlay's images entry replaces", [item.path, container.image])
}

deny contains msg if {
	some item in input
	in_overlay(item)
	kustomization(item)
	some image in object.get(item.contents, "images", [])
	not startswith(object.get(image, "digest", ""), "sha256:")
	msg := sprintf("K8S-04: %s sets image %q without a digest", [item.path, image.name])
}
