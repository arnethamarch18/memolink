
import flet as ft

from database.db import (
    init_db,
    add_link,
    list_links,
    search_links,
    update_keywords,
    delete_link,
    find_by_url,
)

from services.metadata import fetch_metadata
from services.urls import (
    normalize_url,
    domain_of,
    extract_first_url,
)


def main(page: ft.Page):

    # =========================
    # PAGE CONFIGURATION
    # =========================

    page.title = "Link Collector"
    page.theme_mode = ft.ThemeMode.LIGHT
    page.bgcolor = "#F7F7F2"
    page.padding = 0

    init_db()

    # =========================
    # RESPONSIVE CENTER LAYOUT
    # =========================

    def get_content_width():

        screen_width = page.width or 400

        # Mobile: use almost full screen width.
        # Larger screens: limit content width.
        return min(600, max(280, screen_width - 32))

    def centered_content(content):

        return ft.SafeArea(
            content=ft.Row(
                [
                    ft.Container(
                        width=get_content_width(),
                        padding=16,
                        content=content,
                    )
                ],
                alignment=ft.MainAxisAlignment.CENTER,
                vertical_alignment=ft.CrossAxisAlignment.START,
                expand=True,
            )
        )

    # =========================
    # INPUT COMPONENTS
    # =========================

    query = ft.TextField(
        hint_text="Cari keyword atau topik...",
        prefix_icon=ft.Icons.SEARCH,
        border=ft.OutlineInputBorder(
            border_radius=18
        ),
        filled=True,
        bgcolor="#FFFFFF",
        expand=True,
        on_change=lambda e: render_collection(),
    )

    url_input = ft.TextField(
        label="URL",
        hint_text="https://example.com/article",
    )

    keyword_input = ft.TextField(
        label="Keyword",
        hint_text="contoh: resep kopi susu",
    )

    status = ft.Text(
        size=12,
        color="#647067",
    )

    collection = ft.Column(
        spacing=12,
        horizontal_alignment=ft.CrossAxisAlignment.CENTER,
    )

    view_mode = {
        "value": "grid"
    }

    # =========================
    # HELPER FUNCTIONS
    # =========================

    def snack(message):

        page.show_dialog(
            ft.SnackBar(
                content=ft.Text(message)
            )
        )

    def set_status(message, color):

        status.value = message
        status.color = color

        page.update()

    def open_url(url):

        async def do_open(e=None):

            await ft.UrlLauncher().launch_url(url)

        page.run_task(do_open)

    # =========================
    # LINK CARD
    # =========================

    def link_card(item, compact=False):

        (
            link_id,
            url,
            keywords,
            title,
            image_url,
            domain,
            saved_at,
        ) = item

        title_text = keywords or title or domain

        preview = (
            ft.Image(
                src=image_url,
                height=130,
                width=float("inf"),
                fit=ft.BoxFit.COVER,
                error_content=ft.Icon(
                    ft.Icons.LINK,
                    size=30,
                    color="#537A63",
                ),
            )
            if image_url
            else ft.Container(
                content=ft.Column(
                    [
                        ft.Icon(
                            ft.Icons.LINK,
                            size=30,
                            color="#537A63",
                        ),
                        ft.Text(
                            domain or "Saved link",
                            color="#537A63",
                            size=12,
                        ),
                    ],
                    horizontal_alignment=ft.CrossAxisAlignment.CENTER,
                    alignment=ft.MainAxisAlignment.CENTER,
                ),
                height=130,
                bgcolor="#E8EFE8",
                border_radius=12,
            )
        )

        return ft.Container(
            content=ft.Column(
                [
                    ft.Container(
                        content=preview,
                        border_radius=12,
                        clip_behavior=ft.ClipBehavior.ANTI_ALIAS,
                    ),

                    ft.Text(
                        title_text,
                        weight=ft.FontWeight.BOLD,
                        size=14,
                        max_lines=2,
                    ),

                    ft.Text(
                        domain or domain_of(url),
                        size=11,
                        color="#758078",
                    ),

                    ft.Row(
                        [
                            ft.TextButton(
                                "Open",
                                icon=ft.Icons.OPEN_IN_NEW,
                                on_click=lambda e, u=url: open_url(u),
                            ),

                            ft.PopupMenuButton(
                                items=[
                                    ft.PopupMenuItem(
                                        content=ft.Text("Edit keyword"),
                                        on_click=lambda e, i=link_id, k=keywords: edit_dialog(i, k),
                                    ),
                                    ft.PopupMenuItem(
                                        content=ft.Text("Hapus"),
                                        on_click=lambda e, i=link_id: remove_link(i),
                                    ),
                                ]
                            ),
                        ],
                        alignment=ft.MainAxisAlignment.SPACE_BETWEEN,
                    ),
                ],
                spacing=8,
            ),

            padding=12,
            bgcolor="#FFFFFF",
            border_radius=18,
            border=ft.Border.all(1, "#E7EAE4"),
            expand=True,
        )

    # =========================
    # RENDER COLLECTION
    # =========================

    def render_collection():

        collection.controls.clear()

        q = query.value or ""

        rows = (
            search_links(q)
            if q.strip()
            else list_links()
        )

        if not rows:

            collection.controls.append(
                ft.Container(
                    content=ft.Column(
                        [
                            ft.Icon(
                                ft.Icons.BOOKMARK_BORDER,
                                size=46,
                                color="#78917D",
                            ),

                            ft.Text(
                                "Belum ada link yang cocok",
                                weight=ft.FontWeight.BOLD,
                                size=15,
                                text_align=ft.TextAlign.CENTER,
                            ),

                            ft.Text(
                                "Simpan link pertama kamu atau coba keyword lain.",
                                color="#758078",
                                size=12,
                                text_align=ft.TextAlign.CENTER,
                            ),
                        ],
                        horizontal_alignment=ft.CrossAxisAlignment.CENTER,
                        alignment=ft.MainAxisAlignment.CENTER,
                        spacing=9,
                    ),
                    padding=30,
                    alignment=ft.Alignment.CENTER,
                    width=get_content_width(),
                )
            )

        elif view_mode["value"] == "grid":

            collection.controls.append(
                ft.ResponsiveRow(
                    [
                        ft.Container(
                            content=link_card(row),
                            col={
                                "xs": 12,
                                "sm": 6,
                                "md": 4,
                            },
                        )
                        for row in rows
                    ],
                    spacing=10,
                    run_spacing=10,
                )
            )

        else:

            for row in rows:

                collection.controls.append(
                    link_card(row, compact=True)
                )

        page.update()

    # =========================
    # EDIT KEYWORD
    # =========================

    def edit_dialog(link_id, current):

        edit_field = ft.TextField(
            label="Keyword",
            value=current,
        )

        def save_edit(e):

            if not (edit_field.value or "").strip():

                snack("Keyword wajib diisi.")
                return

            update_keywords(
                link_id,
                edit_field.value.strip(),
            )

            page.pop_dialog()

            render_collection()

            snack("Keyword berhasil diperbarui.")

        dlg = ft.AlertDialog(
            modal=True,
            title=ft.Text("Edit keyword"),
            content=edit_field,
            actions=[
                ft.TextButton(
                    "Batal",
                    on_click=lambda e: page.pop_dialog(),
                ),
                ft.Button(
                    "Simpan",
                    on_click=save_edit,
                ),
            ],
        )

        page.show_dialog(dlg)

    # =========================
    # DELETE LINK
    # =========================

    def remove_link(link_id):

        delete_link(link_id)

        render_collection()

        snack("Link dihapus.")

    # =========================
    # SAVE NEW LINK
    # =========================

    def save_new(e):

        url = (url_input.value or "").strip()

        keywords = (
            keyword_input.value or ""
        ).strip()

        normalized = normalize_url(url)

        if not normalized:

            set_status(
                "Masukkan URL valid yang diawali http:// atau https://",
                "#B54747",
            )
            return

        if not keywords:

            set_status(
                "Keyword wajib diisi minimal satu.",
                "#B54747",
            )
            return

        if find_by_url(normalized):

            set_status(
                "Link ini sudah pernah disimpan.",
                "#B7791F",
            )
            return

        meta = fetch_metadata(normalized)

        add_link(
            normalized,
            keywords,
            meta.get("title"),
            meta.get("image"),
            domain_of(normalized),
        )

        url_input.value = ""
        keyword_input.value = ""

        set_status(
            "Link berhasil disimpan.",
            "#287A4B",
        )

        go_home()

        render_collection()

    # =========================
    # CLIPBOARD
    # =========================

    def paste_from_clipboard(e):

        async def do_paste():

            text = await ft.Clipboard().get()

            if not text or not text.strip():

                snack("Clipboard kosong.")
                return

            url = extract_first_url(text)

            if url:

                url_input.value = url

            else:

                url_input.value = text.strip()

            page.update()

        page.run_task(do_paste)

    # =========================
    # NAVIGATION
    # =========================

    def show_add(e=None):

        url_input.value = ""
        keyword_input.value = ""
        status.value = ""

        async def go_add():

            await page.push_route("/add")

        page.run_task(go_add)

    def go_home(e=None):

        async def navigate():

            await page.push_route("/")

        page.run_task(navigate)

    # =========================
    # VIEW MODE
    # =========================

    def change_view(e):

        view_mode["value"] = e.control.selected[0]

        render_collection()

    # =========================
    # HOME SCREEN
    # =========================

    def build_home_content():

        return ft.Column(
            [
                # Header

                ft.Row(
                    [
                        ft.Column(
                            [
                                ft.Text(
                                    "Link Collector",
                                    size=26,
                                    weight=ft.FontWeight.BOLD,
                                    color="#203B2B",
                                ),

                                ft.Text(
                                    "Semua link penting, satu tempat.",
                                    size=12,
                                    color="#758078",
                                ),
                            ],
                            spacing=2,
                            expand=True,
                        ),

                        ft.IconButton(
                            ft.Icons.ADD_CIRCLE,
                            icon_color="#2F6B45",
                            icon_size=34,
                            tooltip="Tambah link",
                            on_click=show_add,
                        ),
                    ],
                    vertical_alignment=ft.CrossAxisAlignment.CENTER,
                ),

                # Search

                query,

                # Collection heading

                ft.Row(
                    [
                        ft.Text(
                            "Koleksi kamu",
                            size=17,
                            weight=ft.FontWeight.BOLD,
                        ),

                        ft.Container(expand=True),

                        ft.SegmentedButton(
                            selected=[
                                view_mode["value"]
                            ],
                            segments=[
                                ft.Segment(
                                    value="grid",
                                    icon=ft.Icon(
                                        ft.Icons.GRID_VIEW
                                    ),
                                ),
                                ft.Segment(
                                    value="list",
                                    icon=ft.Icon(
                                        ft.Icons.VIEW_LIST
                                    ),
                                ),
                            ],
                            on_change=change_view,
                        ),
                    ],
                    vertical_alignment=ft.CrossAxisAlignment.CENTER,
                ),

                # Collection

                collection,
            ],
            spacing=18,
            horizontal_alignment=ft.CrossAxisAlignment.STRETCH,
        )

    # =========================
    # ADD LINK SCREEN
    # =========================

    def build_add_content():

        return ft.Column(
            [
                ft.Row(
                    [
                        ft.IconButton(
                            ft.Icons.ARROW_BACK,
                            on_click=lambda e: go_home(),
                        ),

                        ft.Text(
                            "Simpan link",
                            size=22,
                            weight=ft.FontWeight.BOLD,
                        ),
                    ],
                ),

                ft.Text(
                    "Tempel URL dan beri keyword supaya gampang ditemukan lagi.",
                    color="#758078",
                    size=13,
                ),

                url_input,

                ft.TextButton(
                    "Paste dari clipboard",
                    icon=ft.Icons.CONTENT_PASTE,
                    on_click=paste_from_clipboard,
                ),

                keyword_input,

                ft.Text(
                    "Contoh keyword: coffee shop, resep, tutorial python",
                    size=11,
                    color="#758078",
                ),

                ft.Button(
                    "Simpan link",
                    icon=ft.Icons.BOOKMARK_ADD,
                    on_click=save_new,
                    bgcolor="#2F6B45",
                    color="#FFFFFF",
                ),

                status,
            ],
            spacing=15,
            horizontal_alignment=ft.CrossAxisAlignment.STRETCH,
        )

    # =========================
    # ROUTE CHANGE
    # =========================

    def route_change(e=None):

        page.views.clear()

        page.views.append(
            ft.View(
                route="/",
                bgcolor="#F7F7F2",
                scroll=ft.ScrollMode.AUTO,
                controls=[
                    centered_content(
                        build_home_content()
                    ),
                ],
            )
        )

        if page.route == "/add":

            page.views.append(
                ft.View(
                    route="/add",
                    bgcolor="#F7F7F2",
                    scroll=ft.ScrollMode.AUTO,
                    controls=[
                        centered_content(
                            build_add_content()
                        ),
                    ],
                )
            )

        render_collection()

        page.update()

    # =========================
    # INITIALIZE
    # =========================

    page.on_route_change = route_change

    route_change()


def start(page: ft.Page):

    main(page)


ft.run(start)
