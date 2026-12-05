import pytest
from django.contrib.auth.models import User
from django.test import Client
from core.models import Job, JobLog, Script, CanvasProject, Provider, AIRequest, Profile, PromptTemplate, Asset

def test_all_admin_pages_render(db):
    u = User.objects.create_superuser("root", password="admin-strong-test-password")
    j = Job.objects.create(user=u, status="running", progress=42, idempotency_key="k")
    JobLog.objects.create(job=j, message="hello")
    Script.objects.create(user=u, title="t", scenes=[{"a":1}])
    CanvasProject.objects.create(user=u, name="c", document={"nodes":[1,2]})
    Provider.objects.create(user=u, name="p", service="llm", base_url="https://x.io", model="m", encrypted_key="e", key_tail="abcd")
    AIRequest.objects.create(user=u, service="llm", endpoint="/x")
    PromptTemplate.objects.create(name="n", prompt="x"*80)
    Asset.objects.create(user=u, name="a", kind="image", path="p", sha256="b"*64, size=2048)
    Profile.objects.create(user=u)
    c = Client(); c.force_login(u)
    for m in ["profile","provider","asset","script","canvasproject","job","joblog","prompttemplate","airequest"]:
        r = c.get(f"/admin/core/{m}/"); assert r.status_code == 200, m
        r = c.get(f"/admin/core/{m}/?q=a"); assert r.status_code == 200, m
    r = c.get(f"/admin/core/job/{j.pk}/change/"); assert r.status_code == 200
    body = r.content.decode()
    assert "hello" in body and "storyframe/admin.css" in body
    assert "sf-badge" in c.get("/admin/core/job/").content.decode()
    assert c.get("/admin/login/").status_code in (200, 302)
