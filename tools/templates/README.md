# Item templates

`families.py` holds the sample item lists for each sector family; `build_all.py` turns them into the Excel files in `templates/`
(`build_hospitality.py` builds the in-depth restaurant/cafe/bar and hotel files from `hospitality_data.py`; run it after `build_all.py`). After editing a list:

```bash
cd tools/templates && python3 build_all.py ../../templates && python3 build_hospitality.py ../../templates
```
