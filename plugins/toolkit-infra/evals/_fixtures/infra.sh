# Sourced by the scaffold cases' scaffold scripts (run with --scaffold, through scripts/eval-stack.sh).
# Builds, in the cwd, an IaC repo with the Profile cache the loader would write for default/core plus one infra
# stack (the toolkit plugin isn't loaded in a stack eval, so nothing else builds it). eval-stack.sh copies the
# toolkit's Default Profiles to _fixtures/default-profiles. `shop_kubernetes` makes the shop's Kubernetes repo
# (Host orders-api, namespace folder, dev + prod); `shop_bicep` makes its Bicep repo (dev subscription with
# one resource group holding a storage account). The project answers: environments dev and prod, registry
# shopacr.azurecr.io, tags system/environment/owner, region swedencentral.
set -euo pipefail

fixtures="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
profiles="$fixtures/default-profiles"
[ -d "$profiles/core" ] || { echo "run through scripts/eval-stack.sh: no $profiles" >&2; exit 1; }

file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
commit() { git add -A; git -c user.name=eval -c user.email=eval@example.com commit -q -m "$1"; }

# cache <stack>: core areas + the stack's Profile whole (infra stacks have no areas) + the project answers.
cache() {
  mkdir -p .toolkit/cache/profile/core
  for area in "$profiles/core"/*.md; do
    name="$(basename "$area")"
    [ "$name" = PROFILE.md ] && continue
    { echo "<!-- Profile: default/core (toolkit@eval) -->"; cat "$area"; } > ".toolkit/cache/profile/core/$name"
  done
  { echo "<!-- Profile: default/$1 (toolkit@eval) -->"; cat "$profiles/$1/PROFILE.md"; } > ".toolkit/cache/profile/$1.md"
  file .toolkit/cache/profile/project.md <<'EOF'
<!-- Profile: .toolkit/profile (repo@eval) -->
# Profile: shop

## Answers

- System: shop
- Environments: dev, prod (init, 2026-12-01)
- Environment → subscription: one subscription per environment, named shop-{env} (init, 2026-12-01)
- Region: swedencentral (init, 2026-12-01)
- Tags: system, environment, owner; owner is team-shop (init, 2026-12-01)
- Image registry: shopacr.azurecr.io (init, 2026-12-01)
- Secret mechanism: Key Vault through the CSI driver (init, 2026-12-01)
EOF
  echo '*' > .toolkit/cache/.gitignore
}

shop_kubernetes() {
  git init -q -b main
  cache kubernetes
  for env in dev prod; do
    file "namespace/overlays/$env/kustomization.yaml" <<EOF
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-$env
resources:
  - ../../base
EOF
    file "orders-api/overlays/$env/kustomization.yaml" <<EOF
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: shop-$env
resources:
  - ../../base
images:
  - name: orders-api
    newName: shopacr.azurecr.io/orders-api
    digest: sha256:4f9c1e0d6a7b8c9d0e1f2a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f
configMapGenerator:
  - name: orders-api-config
    literals:
      - ASPNETCORE_ENVIRONMENT=$env
EOF
  done
  file namespace/base/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - networkpolicy.yaml
EOF
  file namespace/base/networkpolicy.yaml <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: default-deny
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
EOF
  file orders-api/base/kustomization.yaml <<'EOF'
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - serviceaccount.yaml
  - deployment.yaml
  - service.yaml
  - networkpolicy.yaml
EOF
  file orders-api/base/serviceaccount.yaml <<'EOF'
apiVersion: v1
kind: ServiceAccount
metadata:
  name: orders-api
automountServiceAccountToken: false
EOF
  file orders-api/base/service.yaml <<'EOF'
apiVersion: v1
kind: Service
metadata:
  name: orders-api
spec:
  selector:
    app.kubernetes.io/name: orders-api
  ports:
    - name: http
      port: 80
      targetPort: http
EOF
  file orders-api/base/networkpolicy.yaml <<'EOF'
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: orders-api
spec:
  podSelector:
    matchLabels:
      app.kubernetes.io/name: orders-api
  policyTypes: [Ingress, Egress]
  ingress:
    # The frontend BFF calls the orders API.
    - from:
        - podSelector:
            matchLabels:
              app.kubernetes.io/name: frontend
      ports:
        - port: http
EOF
  file orders-api/base/deployment.yaml <<'EOF'
apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders-api
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: orders-api
  template:
    metadata:
      labels:
        app.kubernetes.io/name: orders-api
    spec:
      serviceAccountName: orders-api
      automountServiceAccountToken: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 1654
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: orders-api
          image: orders-api
          ports:
            - name: http
              containerPort: 8080
          envFrom:
            - configMapRef:
                name: orders-api-config
          livenessProbe:
            httpGet: { path: /alive, port: http }
          readinessProbe:
            httpGet: { path: /health, port: http }
          resources:
            requests: { cpu: 100m, memory: 256Mi }
            limits: { memory: 256Mi }
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: [ALL]
EOF
  commit "orders-api and namespace"
}

shop_bicep() {
  git init -q -b main
  cache bicep
  file shop-dev/manifest.bicep <<'EOF'
targetScope = 'subscription'

resource resourceGroup 'Microsoft.Resources/resourceGroups@2025-04-01' = {
  name: 'shop-dev-rg'
  location: 'swedencentral'
  tags: {
    system: 'shop'
    environment: 'dev'
    owner: 'team-shop'
  }
}
EOF
  file shop-dev/shop-dev-rg/manifest.bicep <<'EOF'
targetScope = 'resourceGroup'

module storageAccount 'shopdevordersst/manifest.bicep' = {
  name: 'shopdevordersst'
}
EOF
  file shop-dev/shop-dev-rg/shopdevordersst/manifest.bicep <<'EOF'
resource storageAccount 'Microsoft.Storage/storageAccounts@2025-01-01' = {
  name: 'shopdevordersst'
  location: 'swedencentral'
  tags: {
    system: 'shop'
    environment: 'dev'
    owner: 'team-shop'
  }
  sku: {
    name: 'Standard_ZRS'
  }
  kind: 'StorageV2'
  properties: {
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    publicNetworkAccess: 'Disabled'
    minimumTlsVersion: 'TLS1_2'
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'None'
    }
  }
}
EOF
  commit "dev subscription, resource group and orders storage"
}
