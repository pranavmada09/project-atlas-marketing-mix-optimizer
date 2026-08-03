# ATLAS analytical contract map

| Backend computes | API exposes | Frontend uses |
| --- | --- | --- |
| Dataset validation, KPI and channel aggregation | `/api/dashboard`, `/api/kpis`, `/api/channels` | Executive Dashboard, Performance Intelligence, Reporting |
| Budget optimizer and historical channel-efficiency evaluator | `/api/budget`, `/api/budget/scenarios`, `/api/budget/simulate` | Decision Workspace, Future Intelligence |
| Monthly history, growth calculation and three-month forecast | `/api/dashboard`, `/api/forecast`, `/api/insights` | Future Intelligence, Executive Dashboard, Reporting |
| Health, risk, opportunity, evidence and recommendation engines | `/api/dashboard`, `/api/evidence` | Executive Dashboard, Decision Intelligence, Reporting |
| Marketing and forecast insight engines | `/api/insights` | Performance Intelligence, Future Intelligence |
| Existing Excel report generator | `/api/report/export` | Executive Reporting |

The browser may retain allocation **inputs** between the Decision and Future workspaces. All projected, simulated, health, risk, recommendation, and reporting values remain backend-generated.
