import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),".."))
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import mcp_servers as mc
import pytest
def test_catalog(): assert mc.catalog()["count"]>=10
def test_ssrf():
    for u in ["http://x.com/mcp","https://127.0.0.1/mcp","https://10.0.0.5/mcp","https://localhost/mcp","https://user:pw@x.com/mcp"]:
        with pytest.raises(ValueError): mc.validate_url(u)
    assert mc.validate_url("https://mcp.context7.com/mcp")
def test_consequential_needs_approval():
    with pytest.raises(PermissionError): mc.invoke("github","delete_repo",{},approved=False)
def test_own_server():
    r=mc.own_rpc({"method":"tools/list","id":1},is_owner=False)
    names=[t["name"] for t in r["result"]["tools"]]; assert "magic_brain_status" not in names
    r=mc.own_rpc({"method":"tools/call","params":{"name":"magic_pricing","arguments":{}}},is_owner=False)
    assert "50" in r["result"]["content"][0]["text"]
    r=mc.own_rpc({"method":"tools/call","params":{"name":"magic_brain_status","arguments":{}}},is_owner=False)
    assert "error" in r
