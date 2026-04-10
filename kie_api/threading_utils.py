"""Threading utilities for parallel KIE node execution."""

import threading
from typing import Any, Callable, List, Tuple


def run_parallel_tasks(tasks: List[Tuple[Callable, dict]]) -> List[Any]:
    """Run multiple KIE tasks in parallel using threads.

    Args:
        tasks: List of (function, kwargs) tuples.

    Returns:
        List of results in the same order as tasks.
    """
    results = [None] * len(tasks)
    errors = [None] * len(tasks)

    def worker(index: int, func: Callable, kwargs: dict):
        try:
            results[index] = func(**kwargs)
        except Exception as exc:
            errors[index] = exc

    threads = []
    for i, (func, kwargs) in enumerate(tasks):
        t = threading.Thread(target=worker, args=(i, func, kwargs))
        threads.append(t)
        t.start()

    for t in threads:
        t.join()

    # If any error occurred, raise the first one
    for err in errors:
        if err:
            raise err

    return results
