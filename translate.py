import sys
import json
import torch
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM
from IndicTransToolkit import IndicProcessor

sys.stdout.reconfigure(encoding="utf-8")
sys.stdin.reconfigure(encoding="utf-8")

MODEL_PATH = r"D:\HuggingFace\hub\models--ai4bharat--indictrans2-en-indic-dist-200M\snapshots\2cfd0a20057756d756bf3e53528f492afc52f91a"

try:
    data = json.load(sys.stdin)

    text = data.get("text", "")
    language = data.get("language", "en")

    languages = {
        "kn": "kan_Knda",
        "hi": "hin_Deva"
    }

    if language not in languages:
        print(json.dumps({
            "success": True,
            "translation": text
        }, ensure_ascii=False))
        sys.exit(0)

    target = languages[language]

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

    paragraphs = [
        line.strip()
        for line in text.splitlines()
        if line.strip()
    ]

    translated = []

    for paragraph in paragraphs:
        batch = processor.preprocess_batch(
            [paragraph],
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

        result = processor.postprocess_batch(
            decoded,
            lang=target
        )[0]

        translated.append(result)

    print(json.dumps({
        "success": True,
        "translation": "\n\n".join(translated)
    }, ensure_ascii=False))

except Exception as error:
    print(json.dumps({
        "success": False,
        "error": str(error)
    }, ensure_ascii=False))