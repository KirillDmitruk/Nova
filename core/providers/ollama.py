import json
from dataclasses import dataclass
from urllib.error import HTTPError
from urllib.request import Request, urlopen


class OllamaRequestError(Exception):
    pass


@dataclass
class OllamaProvider:
    model_name: str
    system_prompt: str
    num_ctx: int | None = None
    think: bool | None = None
    num_predict: int | None = None
    timeout: int = 180

    def ask(self, prompt: str) -> str:
        body = {"model": self.model_name, "stream": False, "messages": [
            {"role": "system", "content": self.system_prompt},
            {"role": "user", "content": prompt},
        ]}
        options = {
            key: value
            for key, value in {"num_ctx": self.num_ctx, "num_predict": self.num_predict}.items()
            if value is not None
        }
        if options:
            body["options"] = options
        if self.think is not None:
            body["think"] = self.think
        request = Request("http://127.0.0.1:11434/api/chat",
                          data=json.dumps(body).encode(),
                          headers={"Content-Type": "application/json"})
        try:
            with urlopen(request, timeout=self.timeout) as response:
                answer = json.load(response)["message"]["content"]
        except HTTPError as exc:
            reason = ""
            try:
                with exc:
                    payload = json.loads(exc.read(4096))
                reason = " ".join(str(payload.get("error", "")).split())[:300]
            except (OSError, ValueError, AttributeError):
                pass
            detail = f": {reason}" if reason else ""
            raise OllamaRequestError(f"HTTP {exc.code}{detail}") from exc
        except TimeoutError as exc:
            raise OllamaRequestError(f"Ollama не ответила за {self.timeout} секунд.") from exc
        except (OSError, ValueError, KeyError, TypeError) as exc:
            raise OllamaRequestError(f"Local Ollama request failed: {exc}") from exc
        if not isinstance(answer, str) or not answer.strip():
            raise OllamaRequestError("Empty Ollama response")
        return answer
