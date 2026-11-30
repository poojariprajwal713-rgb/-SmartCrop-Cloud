
import sys
import json
import torch
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
from IndicTransToolkit import IndicProcessor

sys.stdout.reconfigure(encoding="utf-8")
sys.stdin.reconfigure(encoding="utf-8")

MODEL_PATH = r"D:\HuggingFace\hub\models--ai4bharat--indictrans2-en-indic-dist-200M\snapshots\2cfd0a20057756d756bf3e53528f492afc52f91a"

LANGUAGES = {
    "kn": "kan_Knda",
    "hi": "hin_Deva"
}

# Load translation model only once

print("Loading translation model...", file=sys.stderr, flush=True)

tokenizer = AutoTokenizer.from_pretrained(
    MODEL_PATH,
    trust_remote_code=True,
    local_files_only=True
)

model = AutoModelForSeq2SeqLM.from_pretrained(
    MODEL_PATH,
    trust_remote_code=True,
    local_files_only=True
)

model.eval()

processor = IndicProcessor(inference=True)

print("TRANSLATION SERVICE READY", file=sys.stderr, flush=True)


def translate(text, language):

    if language not in LANGUAGES:
        return text

    target = LANGUAGES[language]

    paragraphs = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    if not paragraphs:
        return ""

    translated = []

    # Translate up to four paragraphs together

    for start in range(0, len(paragraphs), 4):

        group = paragraphs[start:start + 4]

        batch = processor.preprocess_batch(
            group,
            src_lang="eng_Latn",
            tgt_lang=target
        )

        inputs = tokenizer(
            batch,
            padding=True,
            truncation=False,
            return_tensors="pt"
        )

        with torch.inference_mode():
            outputs = model.generate(
                **inputs,
                max_new_tokens=512,
                num_beams=5
            )

        decoded = tokenizer.batch_decode(
            outputs,
            skip_special_tokens=True
        )

        results = processor.postprocess_batch(
            decoded,
            lang=target
        )

        translated.extend(results)

    return "\n\n".join(translated)


# Keep accepting requests without reloading the model

for line in sys.stdin:

    try:

        data = json.loads(line)

        text = data.get("text", "")
        language = data.get("language", "en")

        answer = translate(text, language)

        print(json.dumps({
            "success": True,
            "translation": answer
        }, ensure_ascii=False), flush=True)

    except Exception as error:

        print(json.dumps({
            "success": False,
            "error": str(error)
        }, ensure_ascii=False), flush=True)
