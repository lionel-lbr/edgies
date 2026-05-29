# Deploying an app to cluster-k

This file is a reusable deployment checklist for projects that should run on the `cluster-k` Kubernetes home lab.

`cluster-k` runs k3s, Traefik ingress, MetalLB, and a local Docker registry. Traefik is exposed on `192.168.8.200`.

## Deployment defaults

Unless the app needs something different:

- Use one namespace per app.
- Use one replica.
- Use a `ClusterIP` service.
- Expose HTTP apps through Traefik `Ingress`.
- Use `ingressClassName: traefik`.
- Use internal hostnames ending in `.cluster-k` for LAN-only apps.
- Use existing public DNS conventions for public apps: DuckDNS or `lbr-labs.com`.
- Use the local registry for project images.
- Use conservative CPU and memory requests.
- Avoid persistent storage unless the app needs it.
- Use Longhorn for persistent app data that should survive a worker failure.

## Image build and push

Choose an explicit image tag for long-lived services.

```bash
APP_NAME=<app-name>
IMAGE_TAG=0.1.0
REGISTRY=registry.cluster-k

docker build -t ${REGISTRY}/${APP_NAME}:${IMAGE_TAG} .
docker push ${REGISTRY}/${APP_NAME}:${IMAGE_TAG}
```

If deploying from inside the cluster, prefer the in-cluster registry reference in manifests:

```text
docker-registry.registry.svc.cluster.local:5000/<app-name>:<tag>
```

Avoid using `192.168.8.200:80/<app-name>:<tag>` as a Kubernetes image reference. Container runtimes may try HTTPS on port 80 and fail certificate validation.

## Minimal manifests

Create manifests under this repository:

```text
apps/<app-name>/
├── namespace.yaml
├── deployment.yaml
├── service.yaml
└── ingress.yaml
```

Add `pvc.yaml`, `configmap.yaml`, or `secret.yaml` only when needed.

### Namespace

```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: <app-name>
```

### Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: <app-name>
  namespace: <app-name>
  labels:
    app.kubernetes.io/name: <app-name>
    app.kubernetes.io/part-of: cluster-k
spec:
  replicas: 1
  selector:
    matchLabels:
      app.kubernetes.io/name: <app-name>
  template:
    metadata:
      labels:
        app.kubernetes.io/name: <app-name>
        app.kubernetes.io/part-of: cluster-k
    spec:
      containers:
        - name: <app-name>
          image: docker-registry.registry.svc.cluster.local:5000/<app-name>:<tag>
          imagePullPolicy: IfNotPresent
          ports:
            - name: http
              containerPort: 8080
          resources:
            requests:
              cpu: 50m
              memory: 64Mi
            limits:
              cpu: 500m
              memory: 512Mi
          readinessProbe:
            httpGet:
              path: /
              port: http
            periodSeconds: 10
          livenessProbe:
            httpGet:
              path: /
              port: http
            periodSeconds: 20
```

For Node.js apps, start the server on `0.0.0.0`, not `localhost`, and use:

```yaml
resources:
  requests:
    cpu: 100m
    memory: 128Mi
  limits:
    cpu: 1000m
    memory: 512Mi
```

### Service

```yaml
apiVersion: v1
kind: Service
metadata:
  name: <app-name>
  namespace: <app-name>
  labels:
    app.kubernetes.io/name: <app-name>
    app.kubernetes.io/part-of: cluster-k
spec:
  type: ClusterIP
  selector:
    app.kubernetes.io/name: <app-name>
  ports:
    - name: http
      port: 80
      targetPort: http
```

### Ingress

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: <app-name>
  namespace: <app-name>
spec:
  ingressClassName: traefik
  rules:
    - host: <app-name>.cluster-k
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: <app-name>
                port:
                  number: 80
```

For public HTTPS hosts, confirm the hostname and access control first. Do not expose admin tools, dashboards, registries, or file browsers publicly without explicit approval.

## Persistent storage

Use no PVC unless the app needs persistent data.

Use Longhorn for normal persistent app data:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: <app-name>-data
  namespace: <app-name>
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: longhorn
  resources:
    requests:
      storage: 5Gi
```

Longhorn currently runs on nodes labeled:

```text
longhorn-storage=true
```

For storage-heavy apps, add a node selector:

```yaml
nodeSelector:
  longhorn-storage: "true"
```

Ask before using NFS, a static PV, or a mounted data disk.

## Secrets and configuration

Do not commit real secrets.

Use ConfigMaps for non-sensitive values and placeholder Secrets for sensitive values:

```yaml
apiVersion: v1
kind: Secret
metadata:
  name: <app-name>-secret
  namespace: <app-name>
type: Opaque
stringData:
  EXAMPLE_PASSWORD: "CHANGE_ME"
```

If the secret already exists in the cluster, reference it instead of recreating it.

## Validate before applying

From the `cluster-k` repository:

```bash
kubectl apply --dry-run=client -f apps/<app-name>/
kubectl diff -f apps/<app-name>/
```

Apply only after review:

```bash
kubectl apply -f apps/<app-name>/
```

## Verify after applying

```bash
kubectl -n <app-name> get all
kubectl -n <app-name> get ingress
kubectl -n <app-name> get pvc
kubectl -n <app-name> rollout status deploy/<app-name>
kubectl -n <app-name> logs deploy/<app-name> --tail=100
```

Check ingress through Traefik:

```bash
curl -H "Host: <app-name>.cluster-k" http://192.168.8.200/
```

For public hosts:

```bash
curl -H "Host: <public-host>" http://192.168.8.200/
```

## Troubleshooting

If pods are pending:

```bash
kubectl -n <app-name> describe pod <pod-name>
kubectl get nodes -o wide
kubectl describe node <node-name>
```

If pods are crashing:

```bash
kubectl -n <app-name> logs <pod-name> --previous
kubectl -n <app-name> describe pod <pod-name>
```

If image pulls fail:

```bash
kubectl -n <app-name> describe pod <pod-name>
kubectl -n registry get svc docker-registry
kubectl -n registry exec deploy/docker-registry -- wget -qO- http://127.0.0.1:5000/v2/_catalog
```

If ingress returns 404, check the Host rule:

```bash
kubectl get ingress -A
curl -v -H "Host: <host>" http://192.168.8.200/
```

If ingress returns 503, check whether the service has ready endpoints:

```bash
kubectl -n <app-name> get endpoints,endpointslice
kubectl -n <app-name> describe svc <app-name>
```

If `*.cluster-k` does not resolve in a browser, fix client-side DNS, router DNS, `/etc/hosts`, or an internal DNS service. Do not try to fix LAN DNS by changing Kubernetes app manifests.

## Rollback

Check rollout history:

```bash
kubectl -n <app-name> rollout history deploy/<app-name>
```

Rollback the latest deployment change:

```bash
kubectl -n <app-name> rollout undo deploy/<app-name>
```

Do not delete namespaces, PVCs, PVs, secrets, or persistent app data unless explicitly instructed.
