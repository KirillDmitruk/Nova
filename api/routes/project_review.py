import sqlite3

from fastapi import APIRouter, HTTPException

from core.project_review import REPOSITORIES, analyze_project
from logs.logging_config import logger

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.post("/{project_id}/analysis")
def project_analysis(project_id: str) -> dict:
    if project_id not in REPOSITORIES:
        raise HTTPException(404, "Для этого проекта анализ проекта пока не подключён.")
    try:
        return analyze_project(project_id)
    except sqlite3.Error as error:
        logger.warning("Project analysis cache failed: %s", error)
        raise HTTPException(500, "Не удалось прочитать или сохранить локальный отчёт.") from error
    except (OSError, ValueError, KeyError, TypeError) as error:
        logger.warning("Project catalog failed: %s", error)
        raise HTTPException(502, "Не удалось прочитать план проекта из каталога NOVA.") from error
