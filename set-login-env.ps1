# 当前 PowerShell 会话内生效（关闭终端后失效）
$env:LOGIN_USER = "2635432083@qq.com"
$env:LOGIN_PASS = "abc123456"
Write-Host "已设置 LOGIN_USER / LOGIN_PASS（本会话有效）"
