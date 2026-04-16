import re
import sys
from urllib.parse import urljoin

import requests


LOGIN_URL = "https://t-fargo-crm.easyview.xyz/login"
USERNAME = "admin"
PASSWORD = "123"


def safe_unicode_escape(s: str) -> str:
    try:
        return s.encode("unicode_escape").decode("ascii")
    except Exception:
        return repr(s)


def extract_inputs(html: str):
    """
    从 HTML 中提取所有 input 标签（用正则做轻量解析，避免引入 bs4）。
    返回：list[{name,type,value}]
    """
    tags = re.findall(r"<input\b[^>]*>", html, flags=re.I)
    out = []
    for t in tags:
        nm = re.search(r'\bname\s*=\s*["\']([^"\']+)["\']', t, flags=re.I)
        if not nm:
            continue
        name = nm.group(1)
        tp = re.search(r'\btype\s*=\s*["\']([^"\']+)["\']', t, flags=re.I)
        typ = (tp.group(1).lower() if tp else "text").strip()
        val = re.search(r'\bvalue\s*=\s*["\']([^"\']*)["\']', t, flags=re.I)
        value = val.group(1) if val else ""
        out.append({"name": name, "type": typ, "value": value})
    return out


def main():
    s = requests.Session()

    r = s.get(LOGIN_URL, timeout=20, headers={"User-Agent": "Mozilla/5.0"})
    html = r.text or ""

    # 提取 form action
    fm = re.search(r"<form\b[^>]*\baction\s*=\s*([\"']?)([^\"'\s>]+)\1", html, flags=re.I)
    action = fm.group(2) if fm else ""
    post_url = LOGIN_URL if not action else urljoin(LOGIN_URL, action)

    inputs = extract_inputs(html)

    # hidden / csrf 等字段
    fields = {}
    for inp in inputs:
        if inp["type"] == "hidden":
            fields[inp["name"]] = inp["value"]

    # password 字段
    pass_candidates = [i for i in inputs if i["type"] == "password" or "pass" in i["name"].lower()]
    pass_field = pass_candidates[0]["name"] if pass_candidates else None

    # username 字段
    user_candidates = []
    for i in inputs:
        if i["type"] in ("text", "email", "tel", "number", "search") or "user" in i["name"].lower() or "account" in i["name"].lower() or "login" in i["name"].lower() or "name" in i["name"].lower():
            if i["type"] != "hidden" and i["name"] != pass_field:
                user_candidates.append(i)
    user_field = None
    if user_candidates:
        # 优先包含 user/login/account 的
        ranked = sorted(
            user_candidates,
            key=lambda x: (
                0 if any(k in x["name"].lower() for k in ("user", "login", "account")) else 1,
                len(x["name"]),
            ),
        )
        user_field = ranked[0]["name"]

    if not user_field or not pass_field:
        print("FAIL_FORM_PARSE")
        print("GET_status", r.status_code)
        print("post_url", post_url)
        print("user_field", user_field)
        print("pass_field", pass_field)
        # 避免在 f-string 里嵌套转义，直接打印 name/type 的 ASCII-safe 结果
        print("inputs", [safe_unicode_escape(i.get("name", "") + ":" + i.get("type", "")) for i in inputs][:30])
        sys.exit(2)

    fields[user_field] = USERNAME
    fields[pass_field] = PASSWORD

    pr = s.post(
        post_url,
        data=fields,
        timeout=20,
        headers={"Referer": r.url, "User-Agent": "Mozilla/5.0"},
        allow_redirects=True,
    )

    text = pr.text or ""
    low = text.lower()

    # 成功启发：最终 URL 不在 /login 且出现 logout/dashboard，或没有典型错误
    err_hit = any(w in low for w in ("invalid", "error", "failed"))
    logout_hit = any(w in low for w in ("logout", "sign out", "退出"))
    dash_hit = any(w in low for w in ("dashboard", "home", "主页"))

    login_in_url = "/login" in pr.url.lower()

    success = (not login_in_url) and (logout_hit or dash_hit or not err_hit)

    print("GET_status", r.status_code)
    print("POST_status", pr.status_code)
    print("final_url", pr.url)
    print("user_field", user_field)
    print("pass_field", pass_field)
    print("success", success)

    # 输出错误摘要（尽量 ascii-safe）
    m = re.search(r"(error[^<]{0,140}|invalid[^<]{0,140}|failed[^<]{0,140})", text, flags=re.I)
    if m:
        print("error_snippet", safe_unicode_escape(m.group(0))[:300])


if __name__ == "__main__":
    main()

