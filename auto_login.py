"""
从本脚本调用 test1 中的 Playwright 关键字「CRM首页登录」（crmHomePageLogin），
与 e2e/fargo-crm-login.spec.ts 使用同一套流程（验证码、身份验证等）。

依赖：已安装 Node 依赖（test1/node_modules），且 test1 与脚本同属 cus 目录。
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser(
        description="调用 test1 中的 CRM 登录流程（Playwright 关键字 crmHomePageLogin）",
    )
    parser.add_argument("--url", default="https://t-fargo-crm.easyview.xyz/login")
    parser.add_argument(
        "--user",
        default=os.getenv("LOGIN_USER", "2635432083@qq.com"),
    )
    parser.add_argument(
        "--password",
        default=os.getenv("LOGIN_PASS", "abc123456"),
    )
    args = parser.parse_args()

    if not args.user or not args.password:
        raise SystemExit(
            "缺少账号或密码：请使用 --user / --password，或设置环境变量 LOGIN_USER / LOGIN_PASS"
        )

    test1_dir = Path(__file__).resolve().parent / "test1"
    if not (test1_dir / "package.json").is_file():
        raise SystemExit(f"未找到 test1 项目目录：{test1_dir}")

    env = os.environ.copy()
    env["FARGO_LOGIN_USER"] = args.user
    env["FARGO_LOGIN_PASS"] = args.password
    env["FARGO_LOGIN_URL"] = args.url

    npm = "npm.cmd" if sys.platform == "win32" else "npm"
    print(f"[auto_login] 调用 CRM 登录流程：cwd={test1_dir}")
    print(f"[auto_login] FARGO_LOGIN_URL={args.url}")

    proc = subprocess.run(
        [npm, "run", "test:e2e:fargo"],
        cwd=str(test1_dir),
        env=env,
    )
    return int(proc.returncode)


if __name__ == "__main__":
    raise SystemExit(main())
