# Solana Mint Watch

A read-only monitoring agent for researchers tracking a Solana token. It polls every five minutes in watch mode and produces a JSON observation with the finalized slot, timestamp, change alerts, and source links. A single run is useful for scheduled jobs.

## Setup

Use Node.js 22 or later. Copy .env.example to .env and set COINGECKO_API_KEY. Run one process per mint from this directory.

    node --env-file=.env watch.mjs JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN
    node --env-file=.env watch.mjs JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN --watch

The first observation establishes a baseline. Failed provider requests leave the baseline intact. Alerts compare against the prior successful observation, so reading the same values again does not repeat the alert. Reports are JSON lines on stdout and require no account, wallet connection, or notification service.

## How CoinGecko API is used

CoinGecko provides token identity, 24-hour USD volume, and indexed liquidity. A liquidity alert fires at a decline of at least 25% from the prior observation. The report shows the two observed amounts and attributes the source to CoinGecko API.

## How Solana is used

The agent reads mint and freeze authorities using finalized getAccountInfo, records the exact slot, and reports changes in those authorities. The published Solana Explorer link supports follow-up investigation.

## Evidence

The first GIF shows two live observations of the Jupiter mint on Solana mainnet. The second shows a controlled rule test and the commands to reproduce it. The simulated liquidity and authority changes appear only in the test.

![Two live Jupiter mint observations with CoinGecko data and finalized Solana slots](evidence/live-observations.gif)

![Passing alert rules with a labeled synthetic fixture](evidence/alert-rule-test.gif)
