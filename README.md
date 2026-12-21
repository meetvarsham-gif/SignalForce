# SignalForce
### AI-Powered Innovation Commercialization Decision Engine

SignalForce transforms customer feedback, product engagement, and commercial signals into actionable decisions about which innovations deserve investment.

Instead of relying on intuition alone, SignalForce uses machine learning to help organizations evaluate opportunities, prioritize promising concepts, and allocate resources more effectively.

## 🚀 Key Features

- **AI-Powered Decisions:** Random Forest classification model evaluates innovation opportunities.
- **Portfolio Management:** Organizes concepts into five strategic outcomes.
- **Analytics Dashboard:** Visualizes demand, engagement, feasibility, and commercial potential.
- **Actionable Insights:** Highlights promising opportunities and portfolio risks.
- **CSV Data Upload:** Upload customer observations for analysis.
- **Cloud Storage:** Persists uploaded datasets and analysis results using Amazon S3.

## 🎯 Decision Outcomes

| Outcome | Meaning |
|---|---|
| MVP Build | Ready for minimum viable product development |
| Customer Pilot | Requires validation with customers |
| Reusable Asset | Potential for reuse across products |
| Incubate | Promising but needs further development |
| Archive | Not currently worth pursuing |

## 🧠 Technology Stack

**Frontend**
- React
- TypeScript
- Vite
- Tailwind CSS
- Recharts

**Backend**
- Python
- FastAPI
- Scikit-learn
- Random Forest

**AWS Infrastructure**
- AWS Lambda
- Amazon API Gateway
- Amazon S3
- AWS SAM
- Docker

## 🏗️ Architecture

React Frontend → Amazon API Gateway → AWS Lambda / FastAPI → Machine Learning Engine → Amazon S3

## 📊 Machine Learning

The project uses a Random Forest classifier with eight engineered features:

- Demand intensity
- Repeatability
- Engagement depth
- Revenue potential
- Feasibility
- Strategic fit
- Segment similarity
- Confidence

Reported evaluation metrics on the synthetic dataset:

- Accuracy: 74.17%
- Macro F1: 0.6673
- Weighted F1: 0.738

**Data Disclaimer:** The current model is trained and evaluated using synthetic data. These metrics should not be interpreted as evidence of real-world predictive performance.

## 📂 Project Structure

```text
SignalForce/
├── backend/
│   ├── app/
│   │   ├── artifacts/
│   │   ├── api.py
│   │   ├── ml.py
│   │   ├── features.py
│   │   └── storage.py
│   ├── tests/
│   ├── Dockerfile
│   ├── template.yaml
│   └── requirements.txt
├── frontend/
│   ├── src/
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## 🔒 Cloud Storage

SignalForce uses Amazon S3 to persist:
- Raw uploaded CSV datasets
- Generated analysis results

S3 bucket access is private and server-side encryption is enabled.

## ⚙️ Getting Started

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
pip install -r requirements.txt
python run.py
```

For AWS deployment instructions, see [backend/DEPLOY.md](backend/DEPLOY.md).

## ⚠️ Development Disclaimer

SignalForce is a prototype demonstrating AI-assisted innovation evaluation. Its recommendations are decision-support outputs and should not replace human judgment.

## 🙌 Acknowledgements

Developed with assistance from AI coding tools. The project uses a UI starter/template as a development reference; credit and licensing details should be acknowledged in accordance with the original template's terms.

---

**SignalForce — Turning innovation signals into strategic decisions.**
