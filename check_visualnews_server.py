import pandas as pd

path = "data/newsclippings_prepared/features/train_manifest.csv"
df = pd.read_csv(path)

print("Columns:")
print(df.columns.tolist())

print("\nFirst three pristine rows:")
print(df[df["label"] == 0].head(3).to_string(index=False))
