"""Crypto Investment + Trading Agents — PAPER ONLY (Dec 19, 2026).

User-facing agent team over real CoinGecko market data + NewsAPI.
Hard bounds: no real money, no live orders, no exchange keys, no
profit guarantees. Paper trades fill at the live CoinGecko price
against a simulated $100,000 balance. Research, not financial advice.
"""
from __future__ import annotations
import datetime as dt, json
from decimal import Decimal
import httpx
from sqlalchemy.orm import Session
import db_models as m
from core import coingecko, newsapi, trading as tr

COINS = [("BTC","bitcoin","Bitcoin"),("ETH","ethereum","Ethereum"),("SOL","solana","Solana"),
("XRP","ripple","XRP"),("DOGE","dogecoin","Dogecoin"),("ADA","cardano","Cardano"),
("LINK","chainlink","Chainlink"),("LTC","litecoin","Litecoin"),("AVAX","avalanche-2","Avalanche"),
("DOT","polkadot","Polkadot")]
SYM = {s:(i,n) for s,i,n in COINS}
DISCLAIMER = "Paper trading & research only — simulated money, no real orders, not financial advice. No profit is guaranteed."
AGENTS = [
 {"id":"scout","name":"Market Scout","icon":"🔭","role":"Live prices, movers & trends from CoinGecko"},
 {"id":"analyst","name":"Analyst","icon":"📈","role":"Technical signals from real 7-day price history"},
 {"id":"risk","name":"Risk Guardian","icon":"🛡️","role":"Volatility, concentration & drawdown checks"},
 {"id":"planner","name":"Portfolio Planner","icon":"🧭","role":"Allocation research across coins (paper)"},
 {"id":"trader","name":"Trading Agent","icon":"🤖","role":"Paper buy/sell at live prices, positions & P&L"},
 {"id":"sentiment","name":"News Sentiment","icon":"📰","role":"Crypto headlines via NewsAPI"}]
_cache: dict = {}

def market_as_of() -> str | None:
    """ISO timestamp of the cached CoinGecko snapshot (Round 2:
    payloads carried no as_of, so stale prices looked live)."""
    hit = _cache.get("m")
    return hit[2] if hit and len(hit) > 2 else None

def market() -> list[dict]:
    import time
    hit = _cache.get("m")
    if hit and time.monotonic()-hit[0] < 60: return hit[1]
    ids = ",".join(i for _,i,_ in COINS)
    r = httpx.get(f"{coingecko.COINGECKO_BASE}/coins/markets",
        params={"vs_currency":"usd","ids":ids,"sparkline":"true","price_change_percentage":"24h,7d"},
        headers=coingecko.coingecko_headers(), timeout=15)
    r.raise_for_status()
    by_id = {d["id"]: d for d in r.json()}
    out=[]
    for sym,cid,name in COINS:
        d = by_id.get(cid)
        if not d: continue
        spark = (d.get("sparkline_in_7d") or {}).get("price") or []
        out.append({"symbol":sym,"name":name,"price_usd":d.get("current_price"),
          "change_24h_pct":d.get("price_change_percentage_24h"),
          "change_7d_pct":d.get("price_change_percentage_7d_in_currency"),
          "market_cap_usd":d.get("market_cap"),"volume_24h_usd":d.get("total_volume"),
          "sparkline":[round(float(x),6) for x in spark[::6]][-28:]})
    import time as _t
    _cache["m"]=(_t.monotonic(),out,dt.datetime.now(dt.timezone.utc).isoformat())
    return out

def _signal(c: dict) -> dict:
    s=c["sparkline"]
    if len(s)<8: return {"symbol":c["symbol"],"signal":"insufficient data","score":0,"why":"Not enough history."}
    fast=sum(s[-6:])/6; slow=sum(s)/len(s); mom=(s[-1]/s[0]-1)*100 if s[0] else 0
    score=round(max(-100,min(100,(fast/slow-1)*800+mom*2)),1) if slow else 0
    sig="bullish momentum" if score>15 else "bearish momentum" if score<-15 else "neutral / range"
    return {"symbol":c["symbol"],"signal":sig,"score":score,
      "why":f"7d move {mom:+.1f}%, short-term avg {'above' if fast>slow else 'below'} 7d avg. Research signal only."}

def positions(db,user,prices:dict) -> list[dict]:
    # Decimal throughout (sub-cent prices / fractional qty stay exact);
    # floats only at the JSON edge, rounded for display.
    rows=db.query(m.PaperOrder).filter(m.PaperOrder.user_id==user.id,m.PaperOrder.symbol.in_(list(SYM))).order_by(m.PaperOrder.created_at).all()
    pos:dict={}
    for r in rows:
        p=pos.setdefault(r.symbol,{"symbol":r.symbol,"qty":Decimal(0),"cost_cents":Decimal(0),"realized_cents":Decimal(0)})
        q=Decimal(str(r.quantity)); notional=Decimal(r.limit_price_cents or 0)*q
        if r.side=="buy": p["qty"]+=q; p["cost_cents"]+=notional
        else:
            avg=p["cost_cents"]/p["qty"] if p["qty"] else Decimal(0)
            p["realized_cents"]+=notional-avg*q; p["cost_cents"]-=avg*q; p["qty"]-=q
    out=[]
    for p in pos.values():
        if p["qty"]<=0 and not p["realized_cents"]: continue
        price=Decimal(str(prices.get(p["symbol"]) or 0)); value=price*100*p["qty"]
        out.append({"symbol":p["symbol"],"quantity":str(p["qty"]),
          "avg_cost_usd":round(float(p["cost_cents"]/100/p["qty"]),8) if p["qty"] else None,
          "price_usd":float(price),"value_usd":round(float(value/100),2),
          "unrealized_pnl_usd":round(float((value-p["cost_cents"])/100),2),
          "realized_pnl_usd":round(float(p["realized_cents"]/100),2)})
    return out

def portfolio(db,user) -> dict:
    coins=market(); prices={c["symbol"]:c["price_usd"] for c in coins}
    acct=tr.get_or_create_paper_account(db,user); pos=positions(db,user,prices)
    value=sum(p["value_usd"] for p in pos); cash=acct.balance_cents/100
    orders=db.query(m.PaperOrder).filter(m.PaperOrder.user_id==user.id,m.PaperOrder.symbol.in_(list(SYM))).order_by(m.PaperOrder.created_at.desc()).limit(30).all()
    return {"simulated":True,"as_of":market_as_of(),"cash_usd":round(cash,2),"positions_value_usd":round(value,2),
      "total_value_usd":round(cash+value,2),"starting_usd":100000,
      "total_pnl_usd":round(cash+value-100000,2),"positions":pos,
      "kill_switch":tr.kill_switch_on(db,user),
      "trades":[{"symbol":o.symbol,"side":o.side,"quantity":str(o.quantity),
        "price_usd":(o.limit_price_cents or 0)/100,"simulated":True,
        "created_at":o.created_at.isoformat() if o.created_at else None} for o in orders],
      "note":DISCLAIMER}

def paper_trade(db,user,symbol,side,usd_amount) -> dict:
    symbol=symbol.upper()
    if symbol not in SYM: raise ValueError(f"Unsupported coin {symbol}")
    if usd_amount<=0 or usd_amount>100000: raise ValueError("Paper amount must be $0–$100,000")
    # Kill switch is a hard stop: it is NEVER auto-disabled by a
    # trade attempt. The user must turn it off explicitly.
    if tr.kill_switch_on(db,user):
        raise ValueError("Kill switch is ON — paper trading halted. "
                         "Turn it off explicitly in trading settings "
                         "to paper trade.")
    price_raw=next((c["price_usd"] for c in market() if c["symbol"]==symbol),None)
    if not price_raw: raise ValueError("No live price available — never fabricated")
    price=Decimal(str(price_raw))
    qty=(Decimal(str(usd_amount))/price).quantize(Decimal("0.00000001"))
    if qty<=0: raise ValueError("Paper amount too small at this price")
    if side=="sell":
        held=tr.holdings(db,user,symbol)
        if qty>held: raise ValueError(f"You only hold {held} {symbol} (paper)")
    result=tr.place_paper_order(db,user,symbol=symbol,side=side,quantity=qty,price_usd=price)
    result.update({"price_usd":float(price),"usd_amount":usd_amount,"note":DISCLAIMER})
    return result

def _list_row(db,user,name):
    return db.query(m.Watchlist).filter(m.Watchlist.user_id==user.id,m.Watchlist.name==name).first()
def watchlist(db,user,symbols=None):
    row=_list_row(db,user,"__crypto_watchlist__")
    if symbols is not None:
        symbols=[s.upper() for s in symbols if s.upper() in SYM]
        if row is None: row=m.Watchlist(user_id=user.id,name="__crypto_watchlist__",symbols=symbols); db.add(row)
        else: row.symbols=symbols
        db.commit()
    return {"symbols":(row.symbols if row else ["BTC","ETH","SOL"])}
def _alert_items(db,user):
    row=_list_row(db,user,"__crypto_alerts__")
    items=[]
    if row:
        for s in row.symbols or []:
            try: items.append(json.loads(s))
            except Exception: pass
    return row,items
def _save_alerts(db,user,row,items):
    enc=[json.dumps(x) for x in items]
    if row is None: db.add(m.Watchlist(user_id=user.id,name="__crypto_alerts__",symbols=enc))
    else: row.symbols=enc
    db.commit()
def delete_alert(db,user,alert_ref):
    """Delete one alert by its id, or by numeric index (legacy rows
    without ids). Returns remaining alerts; ValueError if not found."""
    row,items=_alert_items(db,user)
    idx=None
    for i,a in enumerate(items):
        if str(a.get("id"))==str(alert_ref): idx=i; break
    if idx is None:
        try:
            n=int(alert_ref)
            if 0<=n<len(items): idx=n
        except (TypeError,ValueError): pass
    if idx is None: raise ValueError("Alert not found")
    del items[idx]
    _save_alerts(db,user,row,items)
    return alerts(db,user)
def alerts(db,user,add=None):
    row,items=_alert_items(db,user)
    if add:
        import uuid as _uuid
        add={**add,"id":_uuid.uuid4().hex}
        items.append(add)
        _save_alerts(db,user,row,items)
    try: prices={c["symbol"]:c["price_usd"] for c in market()}
    except Exception: prices={}  # alerts still list/delete offline
    for a in items:
        p=prices.get(a["symbol"]); a["price_usd"]=p
        a["triggered"]=bool(p and ((a["direction"]=="above" and p>=a["target_usd"]) or (a["direction"]=="below" and p<=a["target_usd"])))
    return {"alerts":items}

def run_agents(db,user) -> dict:
    coins=market(); sigs=[_signal(c) for c in coins]
    movers=sorted(coins,key=lambda c:abs(c["change_24h_pct"] or 0),reverse=True)[:3]
    port=portfolio(db,user)
    total=port["total_value_usd"] or 1
    conc=max([p["value_usd"]/total for p in port["positions"]],default=0)
    alloc=sorted(sigs,key=lambda s:s["score"],reverse=True)[:4]
    weights=[max(5,s["score"]+50) for s in alloc]; tw=sum(weights)
    news={"articles":[],"note":"NewsAPI not configured."}
    if newsapi.newsapi_configured():
        try: news=newsapi.search_news("cryptocurrency bitcoin ethereum",limit=6)
        except Exception as e: news={"articles":[],"note":f"News unavailable: {e}"}
    return {"agents":AGENTS,"as_of":market_as_of(),"generated_at":dt.datetime.now(dt.timezone.utc).isoformat(),
      "scout":{"top_movers":[{"symbol":c["symbol"],"price_usd":c["price_usd"],"change_24h_pct":c["change_24h_pct"]} for c in movers]},
      "analyst":{"signals":sigs},
      "risk":{"concentration_pct":round(conc*100,1),"cash_pct":round(port["cash_usd"]/total*100,1),
        "note":"High concentration = higher paper risk." if conc>0.4 else "Concentration looks moderate (paper)."},
      "planner":{"suggested_allocation_research":[{"symbol":s["symbol"],"weight_pct":round(w/tw*100,1)} for s,w in zip(alloc,weights)],
        "note":"Research example only — not a recommendation."},
      "trader":{"total_value_usd":port["total_value_usd"],"total_pnl_usd":port["total_pnl_usd"],"positions":port["positions"]},
      "sentiment":news,"disclaimer":DISCLAIMER}
