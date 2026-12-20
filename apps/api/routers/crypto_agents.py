"""Crypto Investment + Trading Agents router — PAPER ONLY."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
import db_models as m
from core import crypto_agents as ca, credits, plans
from core.deps import get_db
from core.security import get_current_user
router = APIRouter(prefix="/v1/crypto-agents", tags=["crypto-agents"])
def gate(db,user): plans.require_feature(db,user,"crypto_agents")
class TradeIn(BaseModel):
    symbol:str; side:str; usd_amount:float=Field(gt=0)
class WatchIn(BaseModel): symbols:list[str]=[]
class AlertIn(BaseModel):
    symbol:str; direction:str; target_usd:float=Field(gt=0)
@router.get("/catalog")
def catalog(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    return {"agents":ca.AGENTS,"coins":[s for s,_,_ in ca.COINS],
      "unlocked":plans.has_feature(db,user,"crypto_agents"),"disclaimer":ca.DISCLAIMER}
@router.get("/market")
def market(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user)
    try: return {"coins":ca.market(),"as_of":ca.market_as_of(),"source":"coingecko","disclaimer":ca.DISCLAIMER}
    except Exception as e: raise HTTPException(502,f"CoinGecko unavailable: {e}")
@router.post("/run")
def run(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user); credits.precheck(db,user,"crypto_agent_run")
    try: out=ca.run_agents(db,user)
    except Exception as e:
        raise HTTPException(502,f"Agent run failed (never charged): {e}")
    credits.spend(db,user,"crypto_agent_run")  # final, on success only
    return out
@router.get("/portfolio")
def portfolio(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user)
    try: return ca.portfolio(db,user)
    except Exception as e: raise HTTPException(502,str(e))
@router.post("/paper-trade",status_code=201)
def trade(p:TradeIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user)
    if p.side not in ("buy","sell"): raise HTTPException(422,"side must be buy|sell")
    try: return ca.paper_trade(db,user,p.symbol,p.side,p.usd_amount)
    except ValueError as e: raise HTTPException(422,str(e))
    except Exception as e: raise HTTPException(502,str(e))
@router.get("/watchlist")
def get_watch(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user); return ca.watchlist(db,user)
@router.post("/watchlist")
def set_watch(p:WatchIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user); return ca.watchlist(db,user,p.symbols)
@router.get("/alerts")
def get_alerts(user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user); return ca.alerts(db,user)
@router.post("/alerts",status_code=201)
def add_alert(p:AlertIn,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user)
    if p.symbol.upper() not in ca.SYM or p.direction not in ("above","below"):
        raise HTTPException(422,"Invalid alert")
    return ca.alerts(db,user,{"symbol":p.symbol.upper(),"direction":p.direction,"target_usd":p.target_usd})

@router.delete("/alerts/{alert_ref}")
def delete_alert(alert_ref:str,user:m.User=Depends(get_current_user),db:Session=Depends(get_db)):
    gate(db,user)
    try: return ca.delete_alert(db,user,alert_ref)
    except ValueError as e: raise HTTPException(404,str(e))
