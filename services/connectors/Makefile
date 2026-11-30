.PHONY: run test fmt build docker

run:
	go run ./cmd/connectors

test:
	go test ./...

fmt:
	go fmt ./...

build:
	CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o bin/connectors ./cmd/connectors

docker:
	docker build -t lumen/connectors:dev .
