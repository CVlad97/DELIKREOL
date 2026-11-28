#!/usr/bin/env python3
"""Offline planning only. Never alters production pricing or payouts."""
import argparse,json,datetime,pathlib
p=argparse.ArgumentParser();p.add_argument('--basket',type=float,default=25);p.add_argument('--commission',type=float,default=0.15);p.add_argument('--delivery-fee',type=float,default=3.5);p.add_argument('--courier-cost',type=float,default=3.0);p.add_argument('--relay-fee',type=float,default=0);p.add_argument('--relay-cost',type=float,default=0);p.add_argument('--payment-rate',type=float,default=0.025);p.add_argument('--payment-fixed',type=float,default=0.25);p.add_argument('--variable-cost',type=float,default=0.35);p.add_argument('--monthly-fixed-cost',type=float,default=100);p.add_argument('--orders-month',type=int,default=300);a=p.parse_args()
if a.basket<=0 or not 0<=a.commission<1 or a.orders_month<0: p.error('Invalid input')
revenue=a.basket*a.commission+a.delivery_fee+a.relay_fee
payment_fee=(a.basket+a.delivery_fee+a.relay_fee)*a.payment_rate+a.payment_fixed
costs=a.courier_cost+a.relay_cost+payment_fee+a.variable_cost
margin=revenue-costs
out={'timestamp':datetime.datetime.now(datetime.timezone.utc).isoformat(),'type':'SIMULATION_NOT_LIVE','inputs':vars(a),'platform_revenue_per_order':round(revenue,2),'estimated_cost_per_order':round(costs,2),'contribution_margin_per_order':round(margin,2),'monthly_contribution_before_fixed_cost':round(margin*a.orders_month,2),'estimated_monthly_result':round(margin*a.orders_month-a.monthly_fixed_cost,2),'break_even_orders':None if margin<=0 else __import__('math').ceil(a.monthly_fixed_cost/margin),'warnings':['Assumptions only: no supplier contract, actual PSP pricing, taxes, refunds, discounts, courier remuneration or actual orders verified.','Do not charge customers, vendors, couriers or relay points using these values without approval and applicable agreements.']}
print(json.dumps(out,ensure_ascii=False,indent=2))
