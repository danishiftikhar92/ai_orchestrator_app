#!/bin/sh
set -e
MODEL="${OLLAMA_DEFAULT_MODEL:-llama3.2}"
echo "Pulling Ollama model: $MODEL"
docker compose exec ollama ollama pull "$MODEL"
echo "Done. Model $MODEL is ready."
