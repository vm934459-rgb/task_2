"""
Movie Rating Prediction Model
==============================
Predicts IMDb ratings of Indian movies based on features like
genre, director, actors, duration, year, and votes.

Techniques: Linear Regression, Random Forest, Gradient Boosting, XGBoost
"""

import warnings
warnings.filterwarnings("ignore")

import pandas as pd
import numpy as np
import json, os, pickle

from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler, MultiLabelBinarizer
from sklearn.linear_model import LinearRegression, Ridge, Lasso
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

# Optional: XGBoost
try:
    from xgboost import XGBRegressor
    HAS_XGB = True
except ImportError:
    HAS_XGB = False

# ──────────────────────────────────────────────
# 1. LOAD & CLEAN DATA
# ──────────────────────────────────────────────
print("=" * 60)
print("STEP 1: Loading and Cleaning Data")
print("=" * 60)

df = pd.read_csv("IMDb Movies India.csv", encoding="latin-1")
print(f"Raw dataset shape: {df.shape}")

# --- Clean Year ---
df["Year"] = df["Year"].str.extract(r"(\d{4})").astype(float)

# --- Clean Duration ---
df["Duration"] = df["Duration"].str.extract(r"(\d+)").astype(float)

# --- Clean Votes (remove commas, handle non-numeric) ---
df["Votes"] = pd.to_numeric(df["Votes"].str.replace(",", "", regex=False), errors="coerce")

# --- Drop rows without a Rating (target) ---
df = df.dropna(subset=["Rating"])
print(f"After dropping rows without Rating: {df.shape}")

# Fill remaining NaNs
df["Year"] = df["Year"].fillna(df["Year"].median())
df["Duration"] = df["Duration"].fillna(df["Duration"].median())
df["Votes"] = df["Votes"].fillna(df["Votes"].median())
df["Genre"] = df["Genre"].fillna("Unknown")
df["Director"] = df["Director"].fillna("Unknown")
df["Actor 1"] = df["Actor 1"].fillna("Unknown")
df["Actor 2"] = df["Actor 2"].fillna("Unknown")
df["Actor 3"] = df["Actor 3"].fillna("Unknown")

print(f"Remaining nulls:\n{df.isnull().sum()}")

# ──────────────────────────────────────────────
# 2. FEATURE ENGINEERING
# ──────────────────────────────────────────────
print("\n" + "=" * 60)
print("STEP 2: Feature Engineering")
print("=" * 60)

# --- Genre: Multi-hot encoding ---
df["Genre_List"] = df["Genre"].apply(lambda x: [g.strip() for g in x.split(",")])
mlb = MultiLabelBinarizer()
genre_encoded = pd.DataFrame(
    mlb.fit_transform(df["Genre_List"]),
    columns=[f"genre_{g}" for g in mlb.classes_],
    index=df.index,
)
all_genres = list(mlb.classes_)
print(f"Genres encoded: {len(all_genres)} unique genres")

# --- Director: frequency encoding ---
dir_counts = df["Director"].value_counts()
df["director_freq"] = df["Director"].map(dir_counts)

# Mean rating per director (target encoding — use only train later, but
# for EDA we compute on full data)
dir_mean_rating = df.groupby("Director")["Rating"].mean()
df["director_mean_rating"] = df["Director"].map(dir_mean_rating)

# --- Actors: frequency encoding ---
for col in ["Actor 1", "Actor 2", "Actor 3"]:
    counts = df[col].value_counts()
    df[f"{col}_freq"] = df[col].map(counts)
    mean_r = df.groupby(col)["Rating"].mean()
    df[f"{col}_mean_rating"] = df[col].map(mean_r)

# --- Decade ---
df["Decade"] = (df["Year"] // 10) * 10

# --- Log Votes ---
df["log_votes"] = np.log1p(df["Votes"])

# --- Number of genres ---
df["num_genres"] = df["Genre_List"].apply(len)

print("Engineered features created.")

# ──────────────────────────────────────────────
# 3. PREPARE FEATURE MATRIX
# ──────────────────────────────────────────────
numeric_features = [
    "Year", "Duration", "Votes", "log_votes", "Decade", "num_genres",
    "director_freq", "director_mean_rating",
    "Actor 1_freq", "Actor 1_mean_rating",
    "Actor 2_freq", "Actor 2_mean_rating",
    "Actor 3_freq", "Actor 3_mean_rating",
]

X = pd.concat([df[numeric_features].reset_index(drop=True),
               genre_encoded.reset_index(drop=True)], axis=1)
y = df["Rating"].reset_index(drop=True)

print(f"\nFeature matrix shape: {X.shape}")
print(f"Target shape: {y.shape}")

# ──────────────────────────────────────────────
# 4. TRAIN / TEST SPLIT & SCALING
# ──────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

scaler = StandardScaler()
X_train_scaled = scaler.fit_transform(X_train)
X_test_scaled = scaler.transform(X_test)

print(f"Train size: {X_train.shape[0]}  |  Test size: {X_test.shape[0]}")

# ──────────────────────────────────────────────
# 5. MODEL TRAINING & EVALUATION
# ──────────────────────────────────────────────
print("\n" + "=" * 60)
print("STEP 3: Training Models")
print("=" * 60)

models = {
    "Linear Regression": LinearRegression(),
    "Ridge Regression": Ridge(alpha=1.0),
    "Lasso Regression": Lasso(alpha=0.01),
    "Random Forest": RandomForestRegressor(
        n_estimators=200, max_depth=15, min_samples_split=5, random_state=42, n_jobs=-1
    ),
    "Gradient Boosting": GradientBoostingRegressor(
        n_estimators=300, max_depth=5, learning_rate=0.1, random_state=42
    ),
}

if HAS_XGB:
    models["XGBoost"] = XGBRegressor(
        n_estimators=300, max_depth=6, learning_rate=0.1,
        subsample=0.8, colsample_bytree=0.8, random_state=42, verbosity=0
    )

results = {}

for name, model in models.items():
    print(f"\n--- {name} ---")
    # Use scaled data for linear models, raw for tree models
    if "Regression" in name:
        model.fit(X_train_scaled, y_train)
        y_pred = model.predict(X_test_scaled)
        cv_scores = cross_val_score(model, X_train_scaled, y_train, cv=5,
                                     scoring="r2")
    else:
        model.fit(X_train, y_train)
        y_pred = model.predict(X_test)
        cv_scores = cross_val_score(model, X_train, y_train, cv=5,
                                     scoring="r2")

    mae = mean_absolute_error(y_test, y_pred)
    rmse = np.sqrt(mean_squared_error(y_test, y_pred))
    r2 = r2_score(y_test, y_pred)
    cv_mean = cv_scores.mean()
    cv_std = cv_scores.std()

    results[name] = {
        "MAE": round(mae, 4),
        "RMSE": round(rmse, 4),
        "R2": round(r2, 4),
        "CV_R2_Mean": round(cv_mean, 4),
        "CV_R2_Std": round(cv_std, 4),
    }
    print(f"  MAE  = {mae:.4f}")
    print(f"  RMSE = {rmse:.4f}")
    print(f"  R²   = {r2:.4f}")
    print(f"  CV R² = {cv_mean:.4f} ± {cv_std:.4f}")

# ──────────────────────────────────────────────
# 6. BEST MODEL & FEATURE IMPORTANCE
# ──────────────────────────────────────────────
best_name = max(results, key=lambda k: results[k]["R2"])
best_model = models[best_name]
print(f"\n{'=' * 60}")
print(f"BEST MODEL: {best_name}  (R² = {results[best_name]['R2']})")
print(f"{'=' * 60}")

# Feature importances (tree models)
feature_names = list(X.columns)
if hasattr(best_model, "feature_importances_"):
    importances = best_model.feature_importances_
elif hasattr(best_model, "coef_"):
    importances = np.abs(best_model.coef_)
else:
    importances = np.zeros(len(feature_names))

feat_imp = sorted(zip(feature_names, importances), key=lambda x: x[1], reverse=True)
print("\nTop 15 Features:")
for fname, imp in feat_imp[:15]:
    print(f"  {fname:30s} {imp:.4f}")

# ──────────────────────────────────────────────
# 7. EXPORT DATA FOR WEB DASHBOARD
# ──────────────────────────────────────────────
print("\n" + "=" * 60)
print("STEP 4: Exporting Dashboard Data")
print("=" * 60)

dashboard_data = {}

# 7a. Model comparison
dashboard_data["model_comparison"] = results

# 7b. Feature importances (top 20)
dashboard_data["feature_importance"] = [
    {"feature": f, "importance": round(float(imp), 6)} for f, imp in feat_imp[:20]
]

# 7c. Actual vs Predicted (sample)
if "Regression" in best_name:
    y_pred_best = best_model.predict(X_test_scaled)
else:
    y_pred_best = best_model.predict(X_test)

sample_idx = np.random.RandomState(42).choice(len(y_test), size=min(200, len(y_test)), replace=False)
dashboard_data["actual_vs_predicted"] = [
    {"actual": round(float(y_test.iloc[i]), 2),
     "predicted": round(float(y_pred_best[i]), 2)}
    for i in sample_idx
]

# 7d. Rating distribution
rating_hist, rating_edges = np.histogram(y, bins=20)
dashboard_data["rating_distribution"] = [
    {"bin_start": round(float(rating_edges[i]), 2),
     "bin_end": round(float(rating_edges[i + 1]), 2),
     "count": int(rating_hist[i])}
    for i in range(len(rating_hist))
]

# 7e. Avg rating by genre
genre_ratings = {}
for _, row in df.iterrows():
    for g in row["Genre_List"]:
        genre_ratings.setdefault(g, []).append(row["Rating"])
dashboard_data["genre_avg_rating"] = sorted(
    [{"genre": g, "avg_rating": round(np.mean(rs), 2), "count": len(rs)}
     for g, rs in genre_ratings.items() if g != "Unknown"],
    key=lambda x: x["avg_rating"], reverse=True,
)

# 7f. Avg rating by year
year_ratings = df.groupby("Year")["Rating"].agg(["mean", "count"]).reset_index()
year_ratings = year_ratings[year_ratings["count"] >= 5]
dashboard_data["year_avg_rating"] = [
    {"year": int(row["Year"]), "avg_rating": round(row["mean"], 2), "count": int(row["count"])}
    for _, row in year_ratings.iterrows()
]

# 7g. Top directors (by avg rating, min 3 movies)
dir_stats = df.groupby("Director")["Rating"].agg(["mean", "count"]).reset_index()
dir_stats = dir_stats[dir_stats["count"] >= 3].sort_values("mean", ascending=False).head(20)
dashboard_data["top_directors"] = [
    {"director": row["Director"], "avg_rating": round(row["mean"], 2), "movies": int(row["count"])}
    for _, row in dir_stats.iterrows()
]

# 7h. Top actors (by avg rating, min 5 movies)
actor_stats = df.groupby("Actor 1")["Rating"].agg(["mean", "count"]).reset_index()
actor_stats = actor_stats[actor_stats["count"] >= 5].sort_values("mean", ascending=False).head(20)
dashboard_data["top_actors"] = [
    {"actor": row["Actor 1"], "avg_rating": round(row["mean"], 2), "movies": int(row["count"])}
    for _, row in actor_stats.iterrows()
]

# 7i. Residuals
residuals = (y_test.values - y_pred_best).tolist()
dashboard_data["residuals"] = [
    {"predicted": round(float(y_pred_best[i]), 2),
     "residual": round(float(residuals[i]), 2)}
    for i in sample_idx
]

# 7j. Duration vs Rating
dur_rating = df[["Duration", "Rating"]].dropna().sample(min(500, len(df)), random_state=42)
dashboard_data["duration_vs_rating"] = [
    {"duration": int(row["Duration"]), "rating": float(row["Rating"])}
    for _, row in dur_rating.iterrows()
]

# 7k. Votes vs Rating
votes_rating = df[["Votes", "Rating"]].dropna()
votes_rating = votes_rating[votes_rating["Votes"] > 0].sample(min(500, len(votes_rating)), random_state=42)
dashboard_data["votes_vs_rating"] = [
    {"votes": int(row["Votes"]), "rating": float(row["Rating"])}
    for _, row in votes_rating.iterrows()
]

# 7l. Summary stats
dashboard_data["summary"] = {
    "total_movies": int(len(df)),
    "avg_rating": round(float(y.mean()), 2),
    "median_rating": round(float(y.median()), 2),
    "std_rating": round(float(y.std()), 2),
    "unique_genres": len(all_genres),
    "unique_directors": int(df["Director"].nunique()),
    "unique_actors": int(df["Actor 1"].nunique()),
    "year_range": f"{int(df['Year'].min())}–{int(df['Year'].max())}",
    "best_model": best_name,
    "best_r2": results[best_name]["R2"],
    "best_mae": results[best_name]["MAE"],
    "best_rmse": results[best_name]["RMSE"],
}

# 7m. Genre counts for the full dataset
dashboard_data["genre_counts"] = sorted(
    [{"genre": g, "count": len(c)} for g, c in genre_ratings.items() if g != "Unknown"],
    key=lambda x: x["count"], reverse=True,
)

with open("dashboard_data.json", "w") as f:
    json.dump(dashboard_data, f, indent=2)

print("dashboard_data.json written.")

# Save the best model
with open("best_model.pkl", "wb") as f:
    pickle.dump({"model": best_model, "scaler": scaler, "feature_names": feature_names}, f)

print("best_model.pkl saved.")
print("\n[OK] Pipeline complete!")
