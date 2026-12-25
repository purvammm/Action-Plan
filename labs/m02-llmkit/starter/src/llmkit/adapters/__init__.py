from .anthropic import AnthropicAdapter
from .base import Adapter
from .gemini import GeminiAdapter
from .ollama import OllamaAdapter
from .openai import OpenAIAdapter

ADAPTERS = {a.provider: a for a in (OpenAIAdapter, AnthropicAdapter, GeminiAdapter, OllamaAdapter)}
__all__ = ["ADAPTERS", "Adapter", "AnthropicAdapter", "GeminiAdapter", "OllamaAdapter", "OpenAIAdapter"]
