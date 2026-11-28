# Item templates

`families.py` holds the sample item lists for each sector family; `build_all.py` turns them into the Excel files in `templates/`
(`build_restaurant.py` built the restaurant/cafe one). After editing a list:

```bash
cd tools/templates && python3 build_all.py ../../templates
```
