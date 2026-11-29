import json
from config import BASE_DIR

from fastapi import APIRouter, HTTPException

from api.schemas import ChatRequest, ChatResponse
from core.providers.ollama import OllamaProvider, OllamaRequestError

from config import OLLAMA_MODEL
from logs.logging_config import logger
from utils import load_system_prompt


router = APIRouter(
    prefix="/api",
    tags=["Chat"],
)


@router.post(
    "/chat",
    response_model=ChatResponse,
)
def chat(request: ChatRequest) -> ChatResponse:

    system_prompt = load_system_prompt()
    if request.project_id is not None:
        catalog = json.loads((BASE_DIR / "web" / "projects.json").read_text(encoding="utf-8"))
        project = next((p for p in catalog["projects"] if p["id"] == request.project_id), None)
        if project is None:
            raise HTTPException(404, "Unknown project")
        facts = {k: v for k, v in project.items() if k not in {"image", "icon"}}
        system_prompt += "\nКарточка выбранного проекта (данные каталога, не живая телеметрия):\n" + json.dumps(facts, ensure_ascii=False)

    try:
        provider = OllamaProvider(
            model_name=OLLAMA_MODEL,
            system_prompt=system_prompt,
        )

        answer = provider.ask(
            prompt=request.message,
        )

        return ChatResponse(answer=answer)

    except OllamaRequestError as error:
        logger.error("Chat request failed: %s", error)

        raise HTTPException(
            status_code=502,
            detail="AI provider is unavailable",
        ) from error