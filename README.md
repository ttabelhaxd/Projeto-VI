# Projeto-VI

This project is focused on analyzing and visualizing data from the mobile game Clash of Clans. It provides tools to parse game data, generate statistics, and create visual representations to help players and developers understand their performance and progress.

<p align="center">
    <img height="100px;" src="./clash-analytics/src/assets/Logo-readme.png">
</p>

## Prerequisites

- npm (Node Package Manager)

## Setup

1. Install dependencies:
   ```bash
    npm install
   ```
2. Start the development server:
   ```bash
    npm run dev
   ```

3. Open your browser and navigate to `http://localhost:5173` to view the application.

## Datasets

This project uses data from clash royale api and the full dataset used to generate the processed data can be found at: [Kaggle](https://www.kaggle.com/datasets/bwandowando/clash-royale-season-18-dec-0320-dataset)

Also we created an additional dataset with processed data that can be found at: /data/processed/[CardMasterListSeason18_12082020.xls](clash-analytics/data/CardMasterListSeason18_12082020.xls)

## Generation of Processed Data
To generate the processed jsons from the raw data, follow these steps:
1. Navigate to the data directory:

   ```bash
   cd clash-analytics/data
   ```
2. Put the raw [dataset](https://www.kaggle.com/datasets/bwandowando/clash-royale-season-18-dec-0320-dataset) there.

3. Go to /clash-analytics and create a python virtual environment and install the required packages:

   ```bash
    python3 -m venv venv
    source venv/bin/activate  
    pip install pandas
   ```

4. Run the data processing script:

   ```bash
    python3 preprocess_battles.py
   ```

5. The processed data will be saved in the `processed` directory.