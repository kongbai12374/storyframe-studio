from django.contrib import admin
from django.utils.html import format_html

from .models import (
    Profile,
    Provider,
    Asset,
    Script,
    CanvasProject,
    Job,
    JobLog,
    PromptTemplate,
    AIRequest,
)

admin.site.site_header = "镜序管理后台"
admin.site.site_title = "镜序管理后台"
admin.site.index_title = "系统管理"

JOB_STATUS = {
    "queued": ("排队中", "queued"),
    "running": ("处理中", "running"),
    "cancel_requested": ("正在取消", "queued"),
    "succeeded": ("已完成", "ok"),
    "failed": ("失败", "bad"),
    "canceled": ("已取消", "idle"),
    "interrupted": ("已中断", "bad"),
}


def _size(num):
    for unit in ["B", "KB", "MB", "GB"]:
        if num < 1024 or unit == "GB":
            return f"{num:.0f} {unit}" if unit == "B" else f"{num:.1f} {unit}"
        num /= 1024


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "quota_display", "api_calls_remaining"]
    search_fields = ["user__username"]

    @admin.display(description="存储空间上限", ordering="quota_bytes")
    def quota_display(self, obj):
        return _size(obj.quota_bytes)


@admin.register(Provider)
class ProviderAdmin(admin.ModelAdmin):
    exclude = ["encrypted_key", "key_tail"]
    list_display = ["name", "service", "model", "user", "key_hint", "active"]
    list_filter = ["service", "active"]
    search_fields = ["name", "model", "base_url", "user__username"]

    @admin.display(description="密钥")
    def key_hint(self, obj):
        return f"•••• {obj.key_tail}" if obj.key_tail else "—"

    def has_add_permission(self, request):
        return False


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "user", "size_display", "tags", "created_at"]
    list_filter = ["kind", "created_at"]
    search_fields = ["name", "tags", "sha256", "user__username"]
    date_hierarchy = "created_at"

    @admin.display(description="文件大小", ordering="size")
    def size_display(self, obj):
        return _size(obj.size)


@admin.register(Script)
class ScriptAdmin(admin.ModelAdmin):
    list_display = ["title", "style", "user", "scene_count", "revision", "updated_at"]
    list_filter = ["style", "updated_at"]
    search_fields = ["title", "synopsis", "user__username"]

    @admin.display(description="分镜数")
    def scene_count(self, obj):
        return len(obj.scenes) if isinstance(obj.scenes, list) else 0


@admin.register(CanvasProject)
class CanvasProjectAdmin(admin.ModelAdmin):
    list_display = ["name", "user", "node_count", "revision", "updated_at"]
    list_filter = ["updated_at"]
    search_fields = ["name", "user__username"]

    @admin.display(description="节点数")
    def node_count(self, obj):
        doc = obj.document if isinstance(obj.document, dict) else {}
        nodes = doc.get("nodes")
        return len(nodes) if isinstance(nodes, list) else 0


class JobLogInline(admin.TabularInline):
    model = JobLog
    extra = 0
    fields = ["created_at", "message"]
    readonly_fields = ["created_at", "message"]
    ordering = ["-created_at"]
    can_delete = False
    max_num = 0

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(Job)
class JobAdmin(admin.ModelAdmin):
    list_display = [
        "__str__",
        "kind",
        "status_badge",
        "progress_bar",
        "stage",
        "user",
        "created_at",
    ]
    list_filter = ["status", "kind", "created_at"]
    search_fields = ["stage", "error", "user__username"]
    date_hierarchy = "created_at"
    inlines = [JobLogInline]

    @admin.display(description="任务状态", ordering="status")
    def status_badge(self, obj):
        label, tone = JOB_STATUS.get(obj.status, (obj.status, "idle"))
        return format_html('<span class="sf-badge sf-{}">{}</span>', tone, label)

    @admin.display(description="完成进度", ordering="progress")
    def progress_bar(self, obj):
        value = max(0, min(100, obj.progress or 0))
        return format_html(
            '<span class="sf-progress"><i style="width:{}%"></i></span>'
            '<span class="sf-progress-num">{}%</span>',
            value,
            value,
        )


@admin.register(JobLog)
class JobLogAdmin(admin.ModelAdmin):
    list_display = ["job", "message", "created_at"]
    search_fields = ["message"]
    list_filter = ["created_at"]


@admin.register(PromptTemplate)
class PromptTemplateAdmin(admin.ModelAdmin):
    list_display = ["name", "prompt_preview"]
    search_fields = ["name", "prompt"]

    @admin.display(description="提示词内容")
    def prompt_preview(self, obj):
        text = obj.prompt or ""
        return text[:60] + ("…" if len(text) > 60 else "")


@admin.register(AIRequest)
class AIRequestAdmin(admin.ModelAdmin):
    list_display = ["id", "user", "service", "status", "http_status", "created_at"]
    list_filter = ["service", "status", "created_at"]
    search_fields = ["endpoint", "user__username"]
    readonly_fields = [
        "user",
        "provider",
        "service",
        "endpoint",
        "status",
        "http_status",
        "created_at",
        "completed_at",
    ]

    def has_add_permission(self, request):
        return False
