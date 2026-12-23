"""Grade one case with DeepEval's G-Eval through a local OpenAI-style server."""
import json, os, re, urllib.request
from deepeval.metrics import GEval
from deepeval.models import DeepEvalBaseLLM
from deepeval.test_case import LLMTestCase, SingleTurnParams

job = json.loads(os.environ["JUDGE_INPUT"])


class Local(DeepEvalBaseLLM):
    calls = 0

    def load_model(self): return self
    def get_model_name(self): return job["model"]

    def generate(self, prompt, schema=None):
        Local.calls += 1
        body = {"model": job["model"], "temperature": 0, "max_tokens": 700, "messages": [{"role": "user", "content": prompt + ("\n" + job["suffix"] if job["suffix"] else "")}]}
        if schema:
            body["response_format"] = {"type": "json_schema", "json_schema": {"name": "grade", "schema": schema.model_json_schema()}}
        req = urllib.request.Request(job["url"] + "/chat/completions", json.dumps(body).encode(), {"content-type": "application/json"})
        text = re.sub(r"<think>.*?</think>", "", json.load(urllib.request.urlopen(req, timeout=500))["choices"][0]["message"]["content"], flags=re.S)
        return schema.model_validate_json(text.strip()) if schema else text

    async def a_generate(self, prompt, schema=None): return self.generate(prompt, schema)


metric = GEval(name="Correct recommendation", evaluation_steps=["Read the policy and precedence rule in the input.", "For each condition, find the newest official record and check whether the condition holds.", job["rubric"]],
               evaluation_params=[SingleTurnParams.INPUT, SingleTurnParams.ACTUAL_OUTPUT], model=Local(), threshold=0.5, async_mode=False)
metric.measure(LLMTestCase(input=job["input"], actual_output=job["output"]), _show_indicator=False)
print(json.dumps({"passed": metric.score >= 0.5, "score": metric.score, "calls": Local.calls}))
