"""Seedance 2.0 image/text-to-video helper."""

import json
import time
from typing import Any

import torch

from .auth import _load_api_key
from .credits import _log_remaining_credits
from .http import TransientKieError, requests
from .jobs import _poll_task_until_complete
from .log import _log
from .results import _extract_result_urls
from .upload import _image_tensor_to_png_bytes, _truncate_url, _upload_image
from .validation import _validate_prompt
from .video import _download_video, _video_bytes_to_comfy_video


CREATE_TASK_URL = "https://api.kie.ai/api/v1/jobs/createTask"
MODEL_OPTIONS = ["bytedance/seedance-2", "bytedance/seedance-2-fast"]
PROMPT_MAX_LENGTH = 2500
PROMPT_MIN_LENGTH = 3
ASPECT_RATIO_OPTIONS = ["1:1", "21:9", "4:3", "3:4", "16:9", "9:16"]
RESOLUTION_OPTIONS = ["480p", "720p"]
# Seedance 2.0 supports 4-15 seconds as per documentation
DURATION_OPTIONS = [str(i) for i in range(4, 16)]


def _validate_prompt_input(prompt: str) -> None:
    if not isinstance(prompt, str):
        raise RuntimeError("Prompt must be a string.")
    if len(prompt) < PROMPT_MIN_LENGTH:
        raise RuntimeError("Prompt must be at least 3 characters long.")
    _validate_prompt(prompt, max_length=PROMPT_MAX_LENGTH)
    try:
        json.dumps({"prompt": prompt})
    except (TypeError, ValueError) as exc:
        raise RuntimeError("Prompt must be JSON-serializable.") from exc


def _validate_options(
    model: str,
    aspect_ratio: str,
    resolution: str,
    duration: str,
    fixed_lens: bool,
    generate_audio: bool,
) -> None:
    if model not in MODEL_OPTIONS:
        raise RuntimeError("Invalid model. Use the pinned enum options.")
    if aspect_ratio not in ASPECT_RATIO_OPTIONS:
        raise RuntimeError("Invalid aspect_ratio. Use the pinned enum options.")
    if resolution not in RESOLUTION_OPTIONS:
        raise RuntimeError("Invalid resolution. Use the pinned enum options.")
    if duration not in DURATION_OPTIONS:
        raise RuntimeError("Invalid duration. Use the pinned enum options.")
    if not isinstance(fixed_lens, bool):
        raise RuntimeError("fixed_lens must be a boolean value.")
    if not isinstance(generate_audio, bool):
        raise RuntimeError("generate_audio must be a boolean value.")


def _validate_image_input(images: torch.Tensor | None) -> torch.Tensor | None:
    if images is None:
        return None
    if not isinstance(images, torch.Tensor):
        raise RuntimeError("images input must be a tensor batch.")
    if images.dim() != 4 or images.shape[-1] != 3:
        raise RuntimeError("images input must have shape [B, H, W, 3].")
    if images.shape[0] < 1:
        raise RuntimeError("images input batch is empty.")
    return images


def _create_seedance2_task(api_key: str, payload: dict[str, Any]) -> tuple[str, str]:
    try:
        response = requests.post(
            CREATE_TASK_URL,
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
            timeout=45,
        )
    except requests.RequestException as exc:
        raise RuntimeError(f"Failed to call createTask endpoint: {exc}") from exc

    if response.status_code == 429 or response.status_code >= 500:
        raise TransientKieError(
            f"createTask returned HTTP {response.status_code}: {response.text}", status_code=response.status_code
        )

    try:
        payload_json: Any = response.json()
    except json.JSONDecodeError as exc:
        raise RuntimeError("createTask endpoint did not return valid JSON.") from exc

    if payload_json.get("code") != 200:
        message = payload_json.get("message") or payload_json.get("msg")
        raise RuntimeError(f"createTask endpoint returned error code {payload_json.get('code')}: {message}")

    task_id = (payload_json.get("data") or {}).get("taskId")
    if not task_id:
        raise RuntimeError("createTask endpoint did not return a taskId.")

    return task_id, response.text


def _build_input_urls(api_key: str, images: torch.Tensor | None, log: bool) -> list[str]:
    if images is None:
        return []

    total_images = images.shape[0]
    # Seedance supports multiple images, but we limit for stability as per earlier models
    upload_count = min(total_images, 2)
    if upload_count > 0:
        _log(log, f"Uploading {upload_count} image(s) for Seedance 2.0...")

    image_urls: list[str] = []
    for idx in range(upload_count):
        png_bytes = _image_tensor_to_png_bytes(images[idx])
        image_url = _upload_image(api_key, png_bytes)
        image_urls.append(image_url)
        _log(log, f"Image {idx + 1} upload success: {_truncate_url(image_url)}")

    return image_urls


def run_seedance2_video(
    model: str,
    prompt: str,
    images: torch.Tensor | None,
    aspect_ratio: str,
    resolution: str,
    duration: str,
    fixed_lens: bool,
    generate_audio: bool,
    poll_interval_s: float,
    timeout_s: int,
    log: bool,
    api_key: str | None = None,
) -> Any:
    _validate_prompt_input(prompt)
    _validate_options(model, aspect_ratio, resolution, duration, fixed_lens, generate_audio)
    images = _validate_image_input(images)

    api_key = _load_api_key(api_key)
    image_urls = _build_input_urls(api_key, images, log)

    payload = {
        "model": model,
        "input": {
            "prompt": prompt,
            "input_urls": image_urls,
            "aspect_ratio": aspect_ratio,
            "resolution": resolution,
            "duration": int(duration),
            "fixed_lens": fixed_lens,
            "generate_audio": generate_audio,
        },
    }

    _log(log, f"Creating Seedance 2.0 task ({model})...")
    start_time = time.time()
    task_id, create_response_text = _create_seedance2_task(api_key, payload)
    _log(log, f"Task created with ID {task_id}. Polling for completion...")

    record_data = _poll_task_until_complete(
        api_key,
        task_id,
        poll_interval_s,
        timeout_s,
        log,
        start_time,
    )

    result_urls = _extract_result_urls(record_data)
    if not result_urls:
        raise RuntimeError("No result URLs found in task record.")
    
    video_url = result_urls[0]
    _log(log, f"Final video URL: {video_url}")

    video_bytes = _download_video(video_url)
    video_output = _video_bytes_to_comfy_video(video_bytes)

    _log_remaining_credits(log, record_data, api_key, _log)
    return video_output
