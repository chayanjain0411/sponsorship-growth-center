"""Create the read-only JSON projection used by the local Growth Center."""

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent
IST = timezone(timedelta(hours=5, minutes=30))
TABLES = {
    "Event": "event", "Targets": "targets", "Brands": "brands",
    "Sponsor contacts": "contacts", "Sponsor campaigns": "campaigns",
    "Sponsor interactions": "interactions", "Brand qualification": "qualification",
    "Partner opportunities": "opportunities", "Opportunity history": "history",
    "Sponsor activations": "activations",
}


def value(cell, field):
    if isinstance(cell, datetime):
        if field == "activity_date" or field in ("history_start", "history_end"):
            return cell.date().isoformat()
        return cell.replace(tzinfo=cell.tzinfo or IST).isoformat()
    if isinstance(cell, float) and cell.is_integer():
        return int(cell)
    return cell


def read(sheet):
    rows = iter(sheet.values)
    header = next(rows)
    return [
        {key: value(cell, key) for key, cell in zip(header, row) if key and cell is not None}
        for row in rows if row and row[0] is not None
    ]


def unique(rows, field):
    indexed = {}
    for row in rows:
        key = row[field]
        if key in indexed and indexed[key] != row:
            raise ValueError(f"Conflicting duplicate {field}={key}")
        indexed[key] = row
    return list(indexed.values())


def build(source, output):
    sponsor = source / "Sponsor Dataset (1).xlsx"
    attendee = source / "Attendee Dataset.xlsx"
    with_workbook = load_workbook(sponsor, read_only=True, data_only=True)
    data = {key: read(with_workbook[sheet]) for sheet, key in TABLES.items()}
    data["guides"] = {sheet: read(with_workbook[sheet]) for sheet in ("Read me", "Field guide")}
    with_workbook.close()
    data["duplicates"] = {}
    for table, field in {
        "brands": "brand_id", "contacts": "contact_id", "campaigns": "sponsor_campaign_id",
        "interactions": "interaction_id", "qualification": "history_id",
        "opportunities": "opportunity_id", "history": "history_id", "activations": "activation_id",
    }.items():
        original = data[table]
        data[table] = unique(original, field)
        data["duplicates"][table] = len(original) - len(data[table])

    book = load_workbook(attendee, read_only=True, data_only=True)
    event = read(book["Event"])[0]
    people = {p["person_id"]: p for p in unique(read(book["People"]), "person_id")}
    external = {pid for pid, p in people.items() if p["person_type"] == "external"}
    first_touch = Counter(people[pid].get("first_campaign_id") for pid in external)
    events = unique(read(book["Check-ins"]), "event_id")
    verified = {
        e["person_id"] for e in events
        if e["person_id"] in external and e["result"] == "admitted"
        and e["verification"] == "verified"
        and event["event_starts_at"] <= e["occurred_at"] <= event["event_ends_at"]
    }
    arrivals = Counter(people[pid].get("first_campaign_id") for pid in verified)
    data["attendee"] = {
        "asOf": event["history_end"], "externalPeople": len(external),
        "verifiedVisitors": len(verified),
        "observedCheckInValues": sorted({f'{e["result"]}/{e["verification"]}' for e in events}),
        "campaigns": [
            {"id": c["campaign_id"], "name": c["campaign_name"], "audience": c["target_audience"],
             "people": first_touch[c["campaign_id"]], "visitors": arrivals[c["campaign_id"]]}
            for c in read(book["Campaigns"])
        ],
    }
    book.close()
    data["sha256"] = {p.name: sha256(p.read_bytes()).hexdigest() for p in (sponsor, attendee)}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(json.dumps({"duplicates": data["duplicates"], "attendee": data["attendee"],
                      "sha256": data["sha256"]}, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path, help="Directory containing the two original workbooks")
    parser.add_argument("--output", type=Path, default=ROOT / "data" / "history.json")
    args = parser.parse_args()
    build(args.source, args.output)
