"""Offline tests for the Luna, Big Sur, Terraform and The Espresso Lab adapters."""

from __future__ import annotations

from typing import Any

import pytest

from scripts import fetch_roasters as fr

TODAY = "2026-12-27"


def product(title: str, body: str, **extra: Any) -> dict[str, Any]:
    base = {
        "handle": "lot",
        "title": title,
        "product_type": "",
        "tags": [],
        "published_at": "2026-12-14T00:00:00-08:00",
        "body_html": body,
        "images": [{"src": "http://cdn.example.com/a.jpg"}],
        "variants": [{"title": "Default Title", "price": "45.00", "available": True}],
    }
    return {**base, **extra}


BIG_SUR_BODY = (
    "<p><span><strong>Country:</strong> Ecuador</span><br><strong>Region: </strong>Loja<br>"
    "<strong>Variety: </strong>Typica Mejorado<br><strong>Process: </strong>{process}<br>"
    "<strong>{label}: </strong>Plum, Raspberry, sweet apricot</p>"
)


@pytest.mark.parametrize("label", ["Flavor notes", "Tasting Notes", "Flavor"])
def test_big_sur_reads_structured_fields_and_cleans_name(label: str) -> None:
    title = (
        "26/27 New Season - Ecuador Finca Alaska del Sur Washed Typica Mejorado "
        "南阿拉斯加 水洗加强铁皮卡 - 150g"
    )
    bean = fr.shopify_bean(
        "Big Sur",
        product(title, BIG_SUR_BODY.format(process="Washed", label=label)),
        fr.SHOPIFY_ROASTERS["Big Sur"],
        today=TODAY,
    )
    assert bean["id"] == "big-sur-lot"
    assert bean["name"] == "Finca Alaska del Sur Washed Typica Mejorado"
    assert bean["origin"] == "Ecuador"
    assert bean["process_variety"] == "Washed · Typica Mejorado"
    assert bean["tasting_notes"] == ["plum", "raspberry", "sweet apricot"]
    assert bean["weight_g"] == 150


def test_big_sur_uses_title_process_when_field_is_a_fermentation_recipe() -> None:
    bean = fr.shopify_bean(
        "Big Sur",
        product(
            "26/27 New Season - Ecuador Finca El Alisal Natural Sidra - 150g",
            BIG_SUR_BODY.format(process="93-hour fermentation + 2-day pre-drying", label="Flavor"),
        ),
        fr.SHOPIFY_ROASTERS["Big Sur"],
        today=TODAY,
    )
    assert bean["process_variety"] == "Natural · Typica Mejorado"


def luna_payload() -> dict[str, Any]:
    sold_out = [{"title": "250 grams / Nov 17th", "price": "33.00", "available": False}]
    return {
        "products": [
            product(
                "Faver Ninco (Pink Bourbon) | Huila, Colombia",
                "<p>Depulped and dry fermented, with honey sweetness.</p>",
                handle="faver", product_type="Coffee", variants=sold_out,
            ),
            product(
                "Carlos Ordoñez Honey | Nariño, Colombia",
                "<p>A cup with flavours like grape jam, tart berries, and cacao.</p>",
                handle="carlos", product_type="Coffee", variants=sold_out,
            ),
            product("Gift Card", "", handle="gift", product_type="Gift Card"),
            product(
                "Kii AA (Field Blend Washed) | Kirinyaga, Kenya (2026)", "",
                handle="kii", product_type="Archive", variants=sold_out,
            ),
        ]
    }


def test_luna_keeps_sold_out_menu_but_not_archive_or_gear() -> None:
    beans = fr.fetch_shopify_roaster(
        "Luna", fr.SHOPIFY_ROASTERS["Luna"],
        fetcher=lambda url, cookies=None: luna_payload(), delay=0, today=TODAY,
    )
    assert [b["name"] for b in beans] == ["Faver Ninco (Pink Bourbon)", "Carlos Ordoñez Honey"]
    faver, carlos = beans
    assert faver["availability"] == "sold_out"
    assert faver["origin"] == "Colombia"
    assert faver["price"]["currency"] == "CAD"
    assert faver["weight_g"] == 250
    # "honey sweetness" describes flavour, so it must not become the process.
    assert faver["process_variety"] == "Pink Bourbon"
    assert carlos["process_variety"] == "Honey"
    assert carlos["tasting_notes"] == ["grape jam", "tart berries", "cacao"]


def test_luna_archive_becomes_history() -> None:
    history = fr.fetch_luna_history(fetcher=lambda url, cookies=None: luna_payload(), delay=0)
    assert history == [
        {
            "id": "luna-kii",
            "name": "Kii AA (Field Blend Washed)",
            "origin": "Kenya",
            "process_variety": "Washed",
        }
    ]


def terraform_card(slug: str, title: str, rows: dict[str, str], price: str = "$28.00") -> str:
    cells = "".join(
        f'<div class="basic-info-table__row"><dt class="x">{k}</dt><dd class="y">{v}</dd></div>'
        for k, v in rows.items()
    )
    return (
        f'<a class="product-item product-item--has-table" href="/products/{slug}">'
        f'<img alt="{title}" src="https://cdn.shopify.com/{slug}.png?v=1&amp;width=100"/>'
        f"<dl>{cells}</dl><h4>{title}</h4><span>{price}</span></a>"
    )


def test_terraform_follows_pages_and_reads_cards() -> None:
    first = terraform_card(
        "colombia-la-siria-gesha",
        "Colombia - La Siria, Gesha",
        {
            "Tasting Note": "White Flowers + Eucalyptus",
            "Region": "La Argentina, Huila, Colombia",
            "Variety": "Gesha",
            "Process": "Washed",
        },
        "$17.00",
    ) + '<a href="/collections/filter-beans?direction=next&amp;cursor=abc">Load more</a>'
    second = terraform_card(
        "terraform-with-alo-1", "Terraform with Alo", {"Selection": "Washed / Natural"}, "$21.00 – $23.00"
    ) + '<a href="/collections/filter-beans?direction=next&amp;cursor=abc">Load more</a>'
    seen: list[str] = []

    def pages(url: str) -> str:
        seen.append(url)
        return second if "cursor=abc" in url else first

    beans = fr.fetch_terraform(page_fetcher=pages, delay=0, today=TODAY)
    assert len(seen) == 3  # a cursor that yields nothing new ends the loop
    siria, alo = beans
    assert siria["id"] == "terraform-colombia-la-siria-gesha"
    assert siria["name"] == "La Siria, Gesha"
    assert siria["origin"] == "Colombia"
    assert siria["process_variety"] == "Washed · Gesha"
    assert siria["tasting_notes"] == ["white flowers", "eucalyptus"]
    assert siria["price"] == {"amount": 17.0, "currency": "USD", "from": False}
    assert siria["image"] == "https://cdn.shopify.com/colombia-la-siria-gesha.png?v=1&width=100"
    assert alo["name"] == "Terraform with Alo"
    assert alo["process_variety"] == "Washed / Natural"
    assert alo["price"] == {"amount": 21.0, "currency": "USD", "from": True}


def espresso_lab_page(name: str, coffee: bool = True, stock: str = "InStock") -> str:
    ld = (
        '<script type="application/ld+json">{"@type":"Product","name":"%s","offers":'
        '{"price":"100.00","priceCurrency":"AED","availability":"https://schema.org/%s"},'
        '"weight":{"value":200},"image":["https://theespressolab.com/a.png"]}</script>'
    ) % (name, stock)
    if not coffee:
        return ld
    return ld + (
        '<div class="jc-brand">Ethiopia</div>'
        '<div class="tasting-tags"> <span>Cherry</span> <span>Berry Gums</span> </div>'
        '<div class="particulars-row"> <span class="label">Variety:</span>'
        ' <span class="value">Heirloom</span></div>'
        '<div class="particulars-row"><span class="label">Process Type:</span>'
        '<span class="value">Natural Anaerobic</span></div>'
    )


def test_espresso_lab_reads_products_and_skips_gear_duplicates_and_failures() -> None:
    listing = "".join(
        f'<a href="https://theespressolab.com/products-details/{s}">x</a>'
        for s in ("harusuke-14", "harusuke-15", "jasmine-cup", "broken", "gone")
    )

    def pages(url: str) -> str:
        if url.endswith("/products/specialty-coffee"):
            return listing
        if url.endswith("jasmine-cup"):
            return espresso_lab_page("Jasmine Cup", coffee=False)
        if url.endswith("broken"):
            raise TimeoutError("slow")
        if url.endswith("gone"):
            return espresso_lab_page("Gone", stock="OutOfStock")
        return espresso_lab_page("Harusuke")

    beans = fr.fetch_espresso_lab(page_fetcher=pages, delay=0, today=TODAY)
    assert [b["id"] for b in beans] == ["the-espresso-lab-harusuke-14"]
    bean = beans[0]
    assert bean["roaster"] == "The Espresso Lab"
    assert bean["origin"] == "Ethiopia"
    assert bean["process_variety"] == "Anaerobic Natural · Heirloom"
    assert bean["tasting_notes"] == ["cherry", "berry gums"]
    assert bean["price"] == {"amount": 100.0, "currency": "AED", "from": False}
    assert bean["weight_g"] == 200


def test_espresso_lab_rejects_a_mostly_failed_run() -> None:
    listing = "".join(
        f'<a href="/products-details/lot-{i}">x</a>' for i in range(4)
    )

    def pages(url: str) -> str:
        if url.endswith("/products/specialty-coffee"):
            return listing
        if url.endswith("lot-0"):
            return espresso_lab_page("Only one")
        raise TimeoutError("slow")

    with pytest.raises(RuntimeError):
        fr.fetch_espresso_lab(page_fetcher=pages, delay=0, today=TODAY)
