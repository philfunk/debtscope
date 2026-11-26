#!/usr/bin/env python3
"""Build DebtScope's reproducible public-data snapshot.

Coverage: all IMF-covered European economies in the defined country universe,
G20 members and other major regional economies. No credentials are required.
"""
from __future__ import annotations

import json
import math
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "src" / "data" / "debt_snapshot.json"
IMF = "https://www.imf.org/external/datamapper/api/v1"
WB = "https://api.worldbank.org/v2"
EUROPE = [
    "AUT", "BEL", "BGR", "HRV", "CYP", "CZE", "DNK", "EST", "FIN", "FRA",
    "DEU", "GRC", "HUN", "IRL", "ITA", "LVA", "LTU", "LUX", "MLT", "NLD",
    "POL", "PRT", "ROU", "SVK", "SVN", "ESP", "SWE", "ISL", "NOR", "CHE",
    "GBR", "UKR", "RUS", "BLR", "MDA", "ALB", "BIH", "MNE", "MKD", "SRB",
    "KOS", "TUR", "SMR", "AND", "MCO", "LIE",
]
MAJOR = [
    "USA", "CHN", "JPN", "CAN", "AUS", "KOR", "IND", "IDN", "BRA", "MEX",
    "ARG", "ZAF", "NGA", "EGY", "KEN", "GHA", "ZMB", "PAK", "LKA", "VNM",
    "SAU", "ARE", "QAT", "ISR", "SGP", "MYS", "THA", "PHL", "BGD", "COL",
    "CHL", "PER", "URY", "NZL", "IRN", "IRQ", "KWT", "MAR", "DZA", "ETH",
    "TZA", "UGA", "AGO", "MOZ",
]
COUNTRIES = list(dict.fromkeys([*EUROPE, *MAJOR]))
WB_CODE_MAP = {"KOS": "XKX"}
WB_TO_IMF = {value: key for key, value in WB_CODE_MAP.items()}
IMF_SERIES = {
    "publicDebt": "GGXWDG_NGDP", "overallBalance": "GGXCNL_NGDP",
    "realGrowth": "NGDP_RPCH", "inflation": "PCPIPCH", "gdpUsd": "NGDPD",
    "primaryBalance": "GGXONLB_G01_GDP_PT", "revenue": "GGR_G01_GDP_PT",
    "gddPublic": "GG_DEBT_GDP", "gddCentral": "CG_DEBT_GDP",
    "gddNonfinancialPublic": "NFPS_DEBT_GDP", "gddPublicSector": "PS_DEBT_GDP",
    "gddPrivate": "Privatedebt_all", "gddCorporate": "NFC_ALL",
    "gddHousehold": "HH_ALL", "gddCorporateLS": "NFC_LS", "gddHouseholdLS": "HH_LS",
}
WB_CREDITOR_SERIES = {
    "ppgTotal": "DT.DOD.DPPG.CD", "ppgMultilateral": "DT.DOD.MLAT.CD",
    "ppgBilateral": "DT.DOD.BLAT.CD", "ppgBonds": "DT.DOD.PBND.CD",
    "ppgCommercialBanks": "DT.DOD.PCBK.CD", "ppgOtherPrivate": "DT.DOD.PROP.CD",
}
WB_OUTLOOK_SERIES = {
    "taxRevenue": "GC.TAX.TOTL.GD.ZS",
    "taxIncomeProfits": "GC.TAX.YPKG.ZS",
    "taxGoodsServices": "GC.TAX.GSRV.RV.ZS",
    "govEffectiveness": "GE.EST", "ruleOfLaw": "RL.EST",
    "regulatoryQuality": "RQ.EST", "controlCorruption": "CC.EST",
    "fdiInflows": "BX.KLT.DINV.WD.GD.ZS", "capitalFormation": "NE.GDI.TOTL.ZS",
    "rdExpenditure": "GB.XPD.RSDV.GD.ZS", "unemployment": "SL.UEM.TOTL.ZS",
    "currentAccount": "BN.CAB.XOKA.GD.ZS",
}
YEARS = [str(y) for y in range(2015, 2032)]
WB_YEARS = [str(y) for y in range(2015, 2027)]
session = requests.Session()


def get_json(url: str, attempts: int = 3, timeout: int = 45) -> Any:
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            response = session.get(url, timeout=timeout)
            response.raise_for_status()
            return response.json()
        except Exception as exc:
            last_error = exc
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"Unable to retrieve {url}: {last_error}")


def clean(value: Any) -> float | None:
    return round(float(value), 6) if isinstance(value, (int, float)) and math.isfinite(value) else None


def null_years() -> dict[str, None]:
    return {year: None for year in WB_YEARS}


def build_country(code: str, raw: dict[str, dict[str, Any]], outlook: dict[str, dict[str, Any]], info: dict[str, Any]) -> dict[str, Any]:
    wb_code = WB_CODE_MAP.get(code, code)
    country_info = info[wb_code]
    income_code = country_info["incomeLevel"]["id"]
    creditor: dict[str, dict[str, float | None]] = {}
    creditor_latest: dict[str, dict[str, float | int] | None] = {}
    for field, indicator in WB_CREDITOR_SERIES.items():
        if income_code == "HIC":
            creditor[field] = null_years()
            creditor_latest[field] = None
            continue
        try:
            payload = get_json(f"{WB}/country/{wb_code}/indicator/{indicator}?format=json&date=2015:2026&per_page=100", attempts=2, timeout=35)
            observations = [] if len(payload) < 2 or payload[1] is None else payload[1]
        except RuntimeError as exc:
            print(f"WARNING {code} {indicator}: {exc}", flush=True)
            observations = []
        by_year = {str(row["date"]): clean(row.get("value")) for row in observations}
        creditor[field] = {year: by_year.get(year) for year in WB_YEARS}
        valid = [row for row in observations if row.get("value") is not None]
        latest = max(valid, key=lambda row: int(row["date"])) if valid else None
        creditor_latest[field] = {"year": int(latest["date"]), "usdBn": round(latest["value"] / 1e9, 6)} if latest else None

    series: dict[str, dict[str, float | None]] = {}
    for field in IMF_SERIES:
        values = raw[field].get(code, {})
        series[field] = {year: clean(values.get(year)) for year in YEARS}
    for field in WB_OUTLOOK_SERIES:
        series[field] = {year: outlook.get(field, {}).get(code, {}).get(year) for year in WB_YEARS}

    debt = series["publicDebt"]["2026"]
    primary = series["primaryBalance"]["2026"]
    overall = series["overallBalance"]["2026"]
    net_interest = round(primary - overall, 6) if primary is not None and overall is not None else None
    effective_interest = round(100 * net_interest / debt, 6) if net_interest is not None and debt else None
    latest_ppg = creditor_latest["ppgTotal"]
    gdp = series["gdpUsd"]["2026"]
    ppg_gdp = round(latest_ppg["usdBn"] / gdp * 100, 6) if latest_ppg and gdp else None
    return {
        "code": code, "name": country_info["name"], "region": country_info["region"]["value"],
        "income": country_info["incomeLevel"]["value"], "incomeCode": income_code,
        "series": series, "creditor": creditor, "creditorLatest": creditor_latest,
        "derived": {
            "netInterest2026": net_interest, "effectiveInterest2026": effective_interest,
            "ppgExternalUsdBn": latest_ppg["usdBn"] if latest_ppg else None,
            "ppgExternalYear": latest_ppg["year"] if latest_ppg else None,
            "ppgExternalPct2026Gdp": ppg_gdp,
        },
    }


def main() -> None:
    print(f"Universe: {len(COUNTRIES)} economies ({len(EUROPE)} in Europe list)", flush=True)
    raw: dict[str, dict[str, Any]] = {}
    for field, indicator in IMF_SERIES.items():
        print(f"IMF {indicator}", flush=True)
        payload = get_json(f"{IMF}/{indicator}/USA")
        raw[field] = payload.get("values", {}).get(indicator, {})

    metadata = get_json(f"{WB}/country?format=json&per_page=400")
    info = {row["id"]: row for row in metadata[1]}
    missing_metadata = [code for code in COUNTRIES if WB_CODE_MAP.get(code, code) not in info]
    if missing_metadata:
        raise RuntimeError(f"Missing World Bank metadata: {missing_metadata}")

    wb_codes = [WB_CODE_MAP.get(code, code) for code in COUNTRIES]
    country_path = ";".join(wb_codes)
    outlook: dict[str, dict[str, Any]] = {}
    for field, indicator in WB_OUTLOOK_SERIES.items():
        print(f"World Bank outlook {indicator}", flush=True)
        payload = get_json(f"{WB}/country/{country_path}/indicator/{indicator}?format=json&date=2015:2026&per_page=5000", timeout=75)
        observations = [] if len(payload) < 2 or payload[1] is None else payload[1]
        by_country: dict[str, dict[str, Any]] = {}
        for row in observations:
            iso = row.get("countryiso3code")
            code = WB_TO_IMF.get(iso, iso)
            if code in COUNTRIES:
                by_country.setdefault(code, {})[str(row["date"])] = clean(row.get("value"))
        outlook[field] = by_country

    with ThreadPoolExecutor(max_workers=8) as pool:
        countries = list(pool.map(lambda code: build_country(code, raw, outlook, info), COUNTRIES))

    world_debt = raw["publicDebt"].get("WEOWORLD", {})
    world_gdp = raw["gdpUsd"].get("WEOWORLD", {})
    payload = {
        "metadata": {
            "generatedAt": datetime.now(timezone.utc).isoformat(), "baseYear": 2026,
            "weoVintage": "October 2026", "fiscalMonitorVintage": "October 2026", "gddVintage": "September 2025",
            "countryUniverse": {
                "total": len(COUNTRIES), "europeanList": len(EUROPE),
                "definition": "EU27, EFTA, United Kingdom, Türkiye, Russia, Belarus, Ukraine, Moldova, Western Balkans, Andorra, Monaco, San Marino and Liechtenstein; plus G20 and major regional economies. IMF coverage governs data availability.",
            },
            "worldPublicDebt2026": clean(world_debt.get("2026")), "worldGdp2026UsdBn": clean(world_gdp.get("2026")),
            "sources": {
                "weo": "https://data.imf.org/en/datasets/IMF.RES:WEO",
                "fiscalMonitor": "https://www.imf.org/external/datamapper/datasets/FM",
                "gdd": "https://www.imf.org/external/datamapper/datasets/GDD",
                "worldBankIds": "https://data.worldbank.org/indicator/DT.DOD.DPPG.CD",
                "worldBankWdi": "https://data.worldbank.org/indicator",
                "worldBankWgi": "https://www.worldbank.org/en/publication/worldwide-governance-indicators",
                "worldBankCountries": "https://api.worldbank.org/v2/country?format=json",
            },
            "indicatorRegistry": {
                **{field: {"source": "IMF DataMapper", "code": code} for field, code in IMF_SERIES.items()},
                **{field: {"source": "World Bank International Debt Statistics", "code": code, "unit": "current US dollars"} for field, code in WB_CREDITOR_SERIES.items()},
                **{field: {"source": "World Bank Worldwide Governance Indicators" if field in {"govEffectiveness", "ruleOfLaw", "regulatoryQuality", "controlCorruption"} else "World Bank World Development Indicators", "code": code} for field, code in WB_OUTLOOK_SERIES.items()},
            },
            "notes": [
                "WEO projections are IMF staff projections, not DebtScope forecasts.",
                "PPG external debt and general-government gross debt have different coverage and denominators; they are displayed side by side, never added.",
                "GDD public/private series are annual historical observations; latest available years vary by economy.",
                "General government, central government, nonfinancial public sector and public sector are nested perimeters, not additive components.",
                "PPG creditor shares use a common latest year per economy; missing values remain null and are never imputed.",
                "Tax, investment, governance, R&D, unemployment and current-account series retain their original source years and definitions.",
            ],
        },
        "countries": countries,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT} ({len(countries)} economies)", flush=True)
    print("Missing primary balance:", [c["code"] for c in countries if c["series"]["primaryBalance"]["2026"] is None])
    print("Missing public debt:", [c["code"] for c in countries if c["series"]["publicDebt"]["2026"] is None])


if __name__ == "__main__":
    main()
