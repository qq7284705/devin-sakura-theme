@echo off
chcp 65001 >nul
title Devin - 樱夜少女主题
cd /d "%~dp0"
node "%~dp0loader.mjs" %*
echo.
if errorlevel 1 (
  echo 主题未能启动，请阅读上方的具体原因。
) else (
  echo Devin 已关闭，主题启动器已退出。
)
pause