import sys,os
sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..")); sys.path.insert(0,os.path.join(os.path.dirname(__file__),"..","..","..","packages","db"))
from core import storage_manager as sm
def test_honest_capacity():
    c=sm.capacity(); assert c["free_total_gb"]<100 and c["gap_gb"]>900 and "No free 1TB" in c["honest"]
def test_archive_and_compress():
    assert sm.archive_plan([{"id":1,"kind":"media","bytes":1000}])["items"][0]["tier"]=="r2"
    assert sm.compress_payload({"a":"x"*1000})["saved_percent"]>50
