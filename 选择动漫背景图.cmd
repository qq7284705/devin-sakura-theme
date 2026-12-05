@echo off
chcp 65001 >nul
title Devin - 选择动漫背景图
cd /d "%~dp0"
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File "%~dp0choose-background.ps1"
echo.
pause