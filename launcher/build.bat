@echo off
chcp 65001 >nul
rem Собирает Bokovoy.exe и Bokovoy-Fast.exe. Нужен только компилятор, который уже есть в Windows.
rem Необязательный параметр: папка, куда положить exe. По умолчанию это папка с игрой.
setlocal
set "GAME=%~dp0..\Bokovoy"
set "OUT=%~1"
if "%OUT%"=="" set "OUT=%GAME%"
set "CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist "%CSC%" goto nocsc
"%CSC%" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /utf8output /out:"%OUT%\Bokovoy.exe" /r:System.dll /r:System.Core.dll /r:System.Drawing.dll /r:System.Windows.Forms.dll /r:"%GAME%\Microsoft.Web.WebView2.Core.dll" /r:"%GAME%\Microsoft.Web.WebView2.WinForms.dll" "%~dp0Bokovoy.cs"
if errorlevel 1 goto failed
copy /y "%OUT%\Bokovoy.exe" "%OUT%\Bokovoy-Fast.exe" >nul
if errorlevel 1 goto failed
echo Готово: Bokovoy.exe и Bokovoy-Fast.exe собраны.
exit /b 0
:nocsc
echo Не найден компилятор .NET Framework 4.
exit /b 1
:failed
echo Не получилось. Закрой игру, если она открыта, и попробуй ещё раз.
exit /b 1
