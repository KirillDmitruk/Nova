import sqlite3
from zipfile import BadZipFile

from fastapi import APIRouter, HTTPException

from core.project_review import REPOSITORIES, analyze_project
from core.providers.ollama import OllamaRequestError
from logs.logging_config import logger

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.post("/{project_id}/analysis")
def project_analysis(project_id: str) -> dict:
    if project_id not in REPOSITORIES:
        raise HTTPException(404, "Для этого проекта анализ GitHub пока не подключён.")
    try:
        return analyze_project(project_id)
    except OllamaRequestError as error:
        logger.warning("Project analysis failed: %s", error)
        raise HTTPException(502, "Ollama не завершила анализ. Проверь модель и повтори попытку.") from error
    except sqlite3.Error as error:
        logger.warning("Project analysis cache failed: %s", error)
        raise HTTPException(500, "Не удалось прочитать или сохранить локальный отчёт.") from error
    except (OSError, ValueError, KeyError, TypeError, BadZipFile) as error:
        logger.warning("Project snapshot failed: %s", error)
        raise HTTPException(502, "Не удалось прочитать снимок GitHub. Проверь интернет и повтори позже.") from error
