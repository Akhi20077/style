from typing import Any, Dict, List, Union

import torch
from transformers import CLIPModel, CLIPProcessor


class EndpointHandler:
    def __init__(self, path=""):
        self.model = CLIPModel.from_pretrained(path)
        self.processor = CLIPProcessor.from_pretrained(path)
        self.model.eval()

    def __call__(self, data: Dict[str, Any]) -> Union[List[float], Dict[str, Any]]:
        text = data.get("inputs", "")
        if isinstance(text, list):
            text = text[0] if text else ""

        text = str(text).strip()
        if not text:
            return {"error": "Missing text input"}

        inputs = self.processor(
            text=[text],
            return_tensors="pt",
            padding=True,
            truncation=True,
        )

        with torch.no_grad():
            features = self.model.get_text_features(**inputs)
            features = features / features.norm(dim=-1, keepdim=True)

        return features[0].tolist()
