from app.lexicon import LEXICON, classify_public_text, crisis, suggest
from app.main import Criteria, query_resources


def test_lexicon_has_no_single_character_terms():
    terms = [
        *[word for topic in LEXICON["topics"] for word in topic["words"]],
        *LEXICON["crisisWords"],
        *[
            term
            for method in LEXICON["methods"]
            for term in [*method["cues"], *method["aliases"]]
        ],
    ]
    assert all(len(term.strip()) > 1 for term in terms)


def test_child_description_suggests_methods_with_evidence():
    suggestions = suggest("小孩平常都不太講話，都自己玩，很安靜")
    child = next(item for item in suggestions if item["tag"] == "兒童與青少年")
    assert child["words"] == ["小孩"]
    assert {method["name"] for method in child["methods"]} == {
        "遊戲治療",
        "沙遊治療",
    }
    assert all(method["words"] for method in child["methods"])


def test_no_single_character_sexuality_match():
    assert suggest("我的個性和性格最近有些改變") == []


def test_crisis_words_take_priority_over_suggestions():
    text = "最近失眠，也會想死"
    assert crisis(text)
    assert suggest(text) == []


def test_public_service_text_uses_aliases_and_keeps_topics_consistent():
    topics, methods = classify_public_text("提供兒童遊戲治療及家庭諮商")
    assert topics == ["兒童與青少年", "家庭與伴侶"]
    assert methods == ["遊戲治療", "家族治療"]


def test_method_filter_is_sent_to_the_resource_query():
    class Result:
        def fetchall(self):
            return []

    class Connection:
        def execute(self, query, params):
            assert "(payload->%s) ?& %s::text[]" in query
            assert params == ["demo", "methods", ["遊戲治療"]]
            return Result()

    assert query_resources(
        Connection(), Criteria(dataset="demo", methods=["遊戲治療"])
    ) == []
