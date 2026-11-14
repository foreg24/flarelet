"""Cross-sensor harmonization of active-fire records.

Raw hotspot counts from MODIS (~1 km) and VIIRS (375 m) are not comparable:
VIIRS sees smaller fires and splits one fire into several pixels, so a naive
series jumps when VIIRS starts in 2012. We harmonize in two steps:

1. **Common unit - fire cell-days.** Detections are snapped to a common grid
   (default 0.01°, ~the MODIS footprint) and counted once per cell per day.
   This removes the pixel-size effect (several 375 m pixels of one fire).
2. **Constant constellation.** Each family is represented by one satellite per
   day (Terra for MODIS, S-NPP for VIIRS; others only fill outages), so counts
   do not jump when a new satellite joins.
3. **Monthly calibration on a stable overlap window.** Where both families
   observe we estimate k_m = MODIS / VIIRS for each calendar month m, shrunk
   toward the all-months ratio so sparse months stay stable. Series are then
   expressed in one reference unit (VIIRS- or MODIS-equivalent).
"""
from dataclasses import dataclass, field
from datetime import date

import numpy as np
import pandas as pd

FAMILIES = ("MODIS", "VIIRS")


@dataclass
class Calibration:
    ratio_by_month: dict[int, float]      # MODIS cell-days per VIIRS cell-day
    pooled_ratio: float | None
    overlap_days: int
    modis_total: float
    viirs_total: float
    monthly_r: float | None = None        # correlation of monthly totals on overlap
    monthly_nmae: float | None = None     # normalized mean abs. error after calibration
    naive_nmae: float | None = None       # same, without calibration (k = 1)
    calibrated: bool = True
    notes: list[str] = field(default_factory=list)

    def as_dict(self) -> dict:
        return {
            "ratio_by_month": {str(k): round(v, 4) for k, v in self.ratio_by_month.items()},
            "pooled_ratio": None if self.pooled_ratio is None else round(self.pooled_ratio, 4),
            "overlap_days": self.overlap_days,
            "modis_total": self.modis_total,
            "viirs_total": self.viirs_total,
            "monthly_r": self.monthly_r,
            "monthly_nmae": self.monthly_nmae,
            "naive_nmae": self.naive_nmae,
            "calibrated": self.calibrated,
            "notes": self.notes,
        }


def primary_satellite_counts(counts: pd.DataFrame, available: pd.DataFrame,
                             priority: dict[str, list[str]]) -> pd.DataFrame:
    """Collapse per-satellite counts to one satellite per family and day.

    `counts`: sensor, acq_date, n (cell-days in the AOI).
    `available`: sensor, acq_date - days each satellite delivered data anywhere.
    Returns family, acq_date, n, sensor.
    """
    out = []
    for fam, sats in priority.items():
        rank = {s: i for i, s in enumerate(sats)}
        avail = available[available["sensor"].isin(sats)].copy()
        if avail.empty:
            continue
        avail["rank"] = avail["sensor"].map(rank)
        chosen = avail.sort_values("rank").drop_duplicates("acq_date")[["sensor", "acq_date"]]
        merged = chosen.merge(counts, on=["sensor", "acq_date"], how="left")
        merged["n"] = merged["n"].fillna(0)
        out.append(merged.assign(family=fam))
    if not out:
        return pd.DataFrame(columns=["family", "acq_date", "n", "sensor"])
    return pd.concat(out, ignore_index=True)[["family", "acq_date", "n", "sensor"]]


def build_daily(counts: pd.DataFrame, start: date, end: date,
                coverage: dict[str, tuple[date, date]]) -> pd.DataFrame:
    """Daily cell-day counts per family on a full date index.

    `counts` has columns family, acq_date, n. Days a family was not observing
    are NaN (unknown), days it observed with no fires are 0.
    """
    idx = pd.date_range(start, end, freq="D")
    out = pd.DataFrame(index=idx, columns=list(FAMILIES), dtype=float)
    for fam in FAMILIES:
        sub = counts[counts["family"] == fam]
        series = pd.Series(sub["n"].to_numpy(dtype=float), index=pd.to_datetime(sub["acq_date"]))
        col = series.reindex(idx).fillna(0.0)
        if fam in coverage:
            lo, hi = coverage[fam]
            col[(idx < pd.Timestamp(lo)) | (idx > pd.Timestamp(hi))] = np.nan
        else:
            col[:] = np.nan
        out[fam] = col
    return out


def calibrate(daily: pd.DataFrame, years: tuple[int, int] | None = None,
              prior_strength: float = 30.0) -> Calibration:
    notes: list[str] = []
    both = daily.dropna(subset=list(FAMILIES))
    if years:
        window = both[(both.index.year >= years[0]) & (both.index.year <= years[1])]
        if window.empty:
            notes.append(f"No overlap in {years[0]}-{years[1]}; calibrated on the full overlap instead.")
        else:
            both = window
    m_tot, v_tot = float(both["MODIS"].sum()), float(both["VIIRS"].sum())
    if both.empty or v_tot == 0 or m_tot == 0:
        notes.append("No overlapping MODIS/VIIRS detections in this area; series are not rescaled.")
        return Calibration({m: 1.0 for m in range(1, 13)}, None, len(both), m_tot, v_tot,
                           calibrated=False, notes=notes)

    pooled = m_tot / v_tot
    by_month = both.groupby(both.index.month)[list(FAMILIES)].sum()
    ratios = {}
    for m in range(1, 13):
        mm, vv = (by_month.loc[m, "MODIS"], by_month.loc[m, "VIIRS"]) if m in by_month.index else (0.0, 0.0)
        # Shrinkage: behaves like `prior_strength` extra VIIRS cell-days at the pooled ratio.
        ratios[m] = float((mm + prior_strength * pooled) / (vv + prior_strength))
    if v_tot < 200:
        notes.append("Few overlapping detections; calibration relies mostly on the pooled ratio.")

    # Skill on overlap: monthly MODIS vs calibrated VIIRS.
    monthly = both.resample("MS").sum()
    k = monthly.index.month.map(ratios).to_numpy()
    pred = monthly["VIIRS"].to_numpy() * k
    obs = monthly["MODIS"].to_numpy()
    denom = obs.sum()
    r = float(np.corrcoef(obs, pred)[0, 1]) if len(obs) > 2 and obs.std() > 0 and pred.std() > 0 else None
    nmae = float(np.abs(obs - pred).sum() / denom) if denom else None
    naive = float(np.abs(obs - monthly["VIIRS"].to_numpy()).sum() / denom) if denom else None
    return Calibration(ratios, pooled, len(both), m_tot, v_tot,
                       monthly_r=None if r is None else round(r, 3),
                       monthly_nmae=None if nmae is None else round(nmae, 3),
                       naive_nmae=None if naive is None else round(naive, 3),
                       notes=notes)


def harmonize(daily: pd.DataFrame, cal: Calibration, reference: str = "VIIRS") -> pd.DataFrame:
    """Return columns value (reference units) and flag ('observed' | 'converted' | 'missing').

    The reference family is used wherever it observed; other days are converted
    from the other family with the month-specific ratio.
    """
    if reference not in FAMILIES:
        raise ValueError(f"reference must be one of {FAMILIES}")
    other = "MODIS" if reference == "VIIRS" else "VIIRS"
    k = daily.index.month.map(cal.ratio_by_month).to_numpy(dtype=float)
    # MODIS = k * VIIRS
    converted = daily[other] / k if reference == "VIIRS" else daily[other] * k

    value = daily[reference].copy()
    flag = pd.Series("observed", index=daily.index)
    use_other = value.isna() & converted.notna()
    value[use_other] = converted[use_other]
    flag[use_other] = "converted"
    flag[value.isna()] = "missing"
    return pd.DataFrame({"value": value, "flag": flag})
