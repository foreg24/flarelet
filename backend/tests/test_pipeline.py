from datetime import date

import numpy as np
import pandas as pd
import pytest

from app import analysis, firms, harmonize
from app.config import FAMILY_PRIORITY


def test_normalize_modis_and_viirs_csv():
    raw = pd.DataFrame({
        "latitude": [19.1, 19.2, 19.3], "longitude": [-99.1, -99.2, -99.3],
        "acq_date": ["2020-04-01"] * 3, "acq_time": [945, 1330, 2010],
        "satellite": ["Terra", "Aqua", "N20"], "instrument": ["MODIS", "MODIS", "VIIRS"],
        "confidence": ["85", "40", "nominal"], "frp": [10, 5, 3], "daynight": ["D", "D", "N"],
        "type": [0, 2, 0],
    })
    df = firms.normalize(raw)
    assert df["sensor"].tolist() == ["MODIS_TERRA", "MODIS_AQUA", "VIIRS_NOAA20"]
    assert df["conf"].tolist() == ["h", "n", "n"]
    assert df["acq_time"].tolist() == ["0945", "1330", "2010"]
    assert df["type"].tolist() == [0, 2, 0]


def test_primary_satellite_falls_back_during_outage():
    d1, d2 = date(2022, 7, 25), date(2022, 7, 26)
    available = pd.DataFrame({"sensor": ["VIIRS_SNPP", "VIIRS_NOAA20", "VIIRS_NOAA20"],
                              "acq_date": [d1, d1, d2]})
    counts = pd.DataFrame({"sensor": ["VIIRS_SNPP", "VIIRS_NOAA20", "VIIRS_NOAA20"],
                           "acq_date": [d1, d1, d2], "n": [5, 9, 7]})
    out = harmonize.primary_satellite_counts(counts, available, FAMILY_PRIORITY).sort_values("acq_date")
    assert out["sensor"].tolist() == ["VIIRS_SNPP", "VIIRS_NOAA20"]  # S-NPP wins when present
    assert out["n"].tolist() == [5, 7]


def _synthetic_daily(k: float, seed: int = 0) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    idx = pd.date_range("2005-01-01", "2020-12-31")
    season = 1 + 20 * np.exp(-0.5 * ((idx.dayofyear - 110) / 25) ** 2)
    viirs = rng.poisson(season * 10).astype(float)
    modis = rng.binomial(viirs.astype(int), k).astype(float)
    viirs[idx < "2012-01-20"] = np.nan
    return pd.DataFrame({"MODIS": modis, "VIIRS": viirs}, index=idx)


def test_calibration_recovers_known_ratio_and_harmonizes():
    daily = _synthetic_daily(k=0.4)
    cal = harmonize.calibrate(daily, (2012, 2019))
    assert cal.pooled_ratio == pytest.approx(0.4, abs=0.01)
    assert all(v == pytest.approx(0.4, abs=0.05) for v in cal.ratio_by_month.values())
    assert cal.monthly_nmae < cal.naive_nmae

    h = harmonize.harmonize(daily, cal, "VIIRS")
    assert (h.loc[:"2012-01-19", "flag"] == "converted").all()
    assert (h.loc["2012-01-20":, "flag"] == "observed").all()
    # Converted MODIS-era years land on the same level as observed VIIRS years.
    annual = h["value"].groupby(h.index.year).sum()
    assert annual.loc[2005:2011].mean() == pytest.approx(annual.loc[2013:2020].mean(), rel=0.05)


def test_calibration_without_overlap_is_flagged():
    daily = _synthetic_daily(0.4)
    daily["VIIRS"] = np.nan
    cal = harmonize.calibrate(daily)
    assert not cal.calibrated and cal.notes


def test_season_and_monthly_products():
    daily = _synthetic_daily(0.4)
    values = harmonize.harmonize(daily, harmonize.calibrate(daily), "VIIRS")["value"]
    years = list(range(2005, 2021))
    monthly = analysis.monthly_table(values, years)
    assert {"z", "percentile", "category"} <= set(monthly[-1])
    start_month = analysis.season_start_month(monthly, years)
    clim = analysis.climatology(values, years)
    season = analysis.climatological_season(clim, start_month)
    assert season["peak"].startswith("04")  # synthetic peak is day 110 (~20 Apr)
    assert season["critical_windows"][0]["start"] < season["peak"] < season["critical_windows"][0]["end"]
    assert all(s["start"] <= s["peak"] <= s["end"] for s in analysis.seasons(values, start_month))


def test_normalize_nrt_files_without_instrument_column():
    """Headers exactly as served by firms.modaps.eosdis.nasa.gov/data/active_fire/ (Sep 2026)."""
    import io
    modis = pd.read_csv(io.StringIO(
        "latitude,longitude,brightness,scan,track,acq_date,acq_time,satellite,confidence,version,bright_t31,frp,daynight\n"
        "-28.86483,-58.81096,300.38,1.48,1.2,2026-09-29,0033,T,20,6.1NRT,288.29,6.22,N\n"
        "-28.69576,-57.90344,302.23,1.3,1.13,2026-09-29,1330,A,85,6.1NRT,291.11,5.65,D\n"))
    viirs = pd.read_csv(io.StringIO(
        "latitude,longitude,bright_ti4,scan,track,acq_date,acq_time,satellite,confidence,version,bright_ti5,frp,daynight\n"
        "9.46221,29.58401,325.6,0.44,0.46,2026-09-29,0003,N20,nominal,2.0NRT,288.32,2.34,N\n"
        "-16.93395,15.26375,322.5,0.42,0.61,2026-09-29,0054,N21,high,2.0NRT,289.99,3.51,N\n"))
    m, v = firms.normalize(modis), firms.normalize(viirs)
    assert m["sensor"].tolist() == ["MODIS_TERRA", "MODIS_AQUA"]
    assert m["conf"].tolist() == ["l", "h"]
    assert m["acq_time"].tolist() == ["0033", "1330"]
    assert v["sensor"].tolist() == ["VIIRS_NOAA20", "VIIRS_NOAA21"]
    assert v["conf"].tolist() == ["n", "h"]
    assert (m["source"] == "NRT").all() and (v["source"] == "NRT").all()
