"""Every setting of the service, read from PRAVAH_* environment variables (or `.env` on a laptop, never in the image).

API keys are `SecretStr`, which prints as `**********`, so a stray log line of the settings cannot leak them. In the
cloud the values come from the service's environment and the keys from Secret Manager (deploy.sh).

The three model back ends:

| PRAVAH_BACKEND | What answers | Needs |
|---|---|---|
| `ollama` | local models through Ollama's native API (development, the real-model pass, recording) | Ollama |
| `hosted` | an OpenAI-compatible Responses API through llmkit's adapter (the cloud) | PRAVAH_HOSTED_API_KEY |
| `replay` | real recorded answers, streamed with their recorded timing (soak tests, CI) | fixtures/model-calls.jsonl |
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .deps import LAB, LABS

Tier = Literal["small", "large"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="PRAVAH_", env_file=str(LAB / ".env"), extra="ignore")

    # ------------------------------------------------------------------ model back ends
    backend: Literal["ollama", "hosted", "replay"] = "ollama"
    ollama_url: str = ""                              # empty: OLLAMA_HOST, else http://127.0.0.1:11434
    small_model: str = "qwen3.5:0.8b"                 # the course's local.tiny for both tiers on a laptop CPU;
    large_model: str = "qwen3.5:0.8b"                 # set local.small (qwen3.5:4b) here with 16 GB of RAM
    embed_model: str = "embeddinggemma:300m"          # local.embed: lab 5 recorded the chunk vectors with it
    hosted_base_url: str = "https://api.openai.com/v1"
    hosted_api_key: SecretStr = SecretStr("")
    hosted_provider: str = "openai"                   # the llmkit route prefix and the price-table provider
    hosted_small: str = "gpt-6-luna"                  # openai.low in the course matrix
    hosted_large: str = "gpt-6.2-sol"                 # openai.balanced
    hosted_embed: str = "text-embedding-3-small"      # openai.embed; needs index/ built by `python -m pravah_ship.index`
    record: str = ""                                  # ollama only: append every model call to this file
    replay_file: str = "fixtures/model-calls.jsonl"
    replay_speed: float = Field(default=1.0, gt=0)    # 1.0 = the recorded timing; kept at 1.0 for the soak test
    num_ctx: int = 16384                              # one context size for every call: Ollama reloads a model
                                                      # when it changes, and lab 11's agent needs 16,384
    daily_tokens: int = 2_000_000                     # llmkit's hard daily budget for hosted calls

    # ------------------------------------------------------------------ the edge
    api_keys: SecretStr = SecretStr("")               # "client:key,client:key"; Secret Manager in the cloud
    rate_per_minute: float = 30.0                     # steady rate per client
    burst: int = 5                                    # requests a client may send at once
    max_streams: int = 4                              # concurrent answers per process (Ollama serves 4 at once)
    deadline_s: float = 30.0                          # the longest any answer may take
    customer_ref_key: SecretStr = SecretStr("dev-only-customer-ref-key")   # HMAC key for customer refs in spans

    # ------------------------------------------------------------------ the assistant
    answer_prompt: str = "mitra-answer.v1"            # the grounded-answer prompt, by id (answer.load_answer_prompt):
                                                      # lab 5's v1, the last one lab 10's gate passed; a candidate
                                                      # ships only after the gate passes it (README, "The prompt")
    today: str = "2027-01-11"                         # the request date; the fake API's fixed clock in the labs
    now: str = "2027-01-11T10:00:00+05:30"
    router_policy: str = "router-policy.yaml"
    prices: str = str(LABS / "m02-llmkit" / "prices.json")
    index_dir: str = "index"                          # chunk vectors for a hosted embedding model
    conversation_ttl_s: float = 1800.0                # conversation state lives in process memory this long
    max_conversations: int = 2000
    approval_ttl_s: float = 900.0                     # an approval card the app never answered expires
    spans_file: str = ""                              # also write spans as JSON lines (offline dashboards)
    service_version: str = "2027.02.1"

    @field_validator("ollama_url")
    @classmethod
    def _ollama(cls, v: str) -> str:
        v = v or os.environ.get("OLLAMA_HOST", "") or "http://127.0.0.1:11434"
        return v if "://" in v else "http://" + v

    def path(self, value: str) -> Path:
        """A setting that names a file, relative to the lab folder unless absolute."""
        p = Path(value).expanduser()
        return p if p.is_absolute() else LAB / p

    def router_policy_path(self) -> Path:
        """The routing policy the service runs: PRAVAH_ROUTER_POLICY (environment or .env), else router-policy.yaml.
        The soak test and the dashboard price with the same file (cost.service_price_book)."""
        return self.path(self.router_policy)

    def model_for(self, tier: Tier) -> str:
        """The model a tier runs on, for the configured back end (replay uses the recorded local names)."""
        if self.backend == "hosted":
            return self.hosted_small if tier == "small" else self.hosted_large
        return self.small_model if tier == "small" else self.large_model

    def keys(self) -> dict[str, str]:
        """client name -> API key, from PRAVAH_API_KEYS."""
        pairs = (p.split(":", 1) for p in self.api_keys.get_secret_value().split(",") if ":" in p)
        return {name.strip(): key.strip() for name, key in pairs if name.strip() and key.strip()}
