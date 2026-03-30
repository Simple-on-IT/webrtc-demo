#!/bin/bash
set -e

# Load environment variables from .env if it exists
if [ -f .env ]; then
  export $(grep -v '^#' .env | xargs)
fi

IMAGE="${DOCKER_IMAGE:?DOCKER_IMAGE is required}"
SSH_USER="${SSH_USER:-root}"
SSH_HOST="${SSH_HOST:?SSH_HOST is required}"
DOCKER_USERNAME="${DOCKER_USERNAME:?DOCKER_USERNAME is required}"

echo "==> [1/4] Build image"
docker build -t "$IMAGE" .

echo "==> [2/4] Login to Docker Hub"
docker login -u "$DOCKER_USERNAME"

echo "==> [3/4] Push to Docker Hub"
docker push "$IMAGE"

echo "==> [4/4] Deploy on server ($SSH_USER@$SSH_HOST)"
ssh "$SSH_USER@$SSH_HOST" "
  docker pull $IMAGE &&
  docker stop webrtc && docker rm webrtc;
  docker run -d --name webrtc --restart unless-stopped -p 3001:3001 $IMAGE
"

echo "==> Done. Deployed to $SSH_HOST"
