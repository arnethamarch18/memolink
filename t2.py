import flet as ft

def main(page: ft.Page):
    page.title = "T2"
    page.theme_mode = ft.ThemeMode.LIGHT
    page.bgcolor = "#F7F7F2"
    if page.platform.is_desktop():
        page.window.width = 420
        page.window.height = 850
    page.add(ft.Text("T2 OK", size=30, color="#203B2B"))

ft.run(main)
