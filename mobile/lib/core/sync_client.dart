import 'dart:convert';

import 'package:http/http.dart' as http;

import 'app_config.dart';
import 'local_store.dart';

/// One purchased module as returned by GET /api/mobile/config.
class MobileModule {
  MobileModule({
    required this.appId,
    required this.slug,
    required this.nameAr,
    required this.nameEn,
    required this.status,
    required this.enabledModules,
    required this.screen,
    required this.queueKinds,
  });

  final String appId;
  final String slug;
  final String nameAr;
  final String nameEn;
  final String status;
  final List<String> enabledModules;

  /// Mobile screen key ('pos_quick_sale', 'school_tuition', ...).
  final String screen;

  /// Sync operation kinds this module may queue offline.
  final List<String> queueKinds;

  factory MobileModule.fromJson(Map<String, dynamic> j) {
    final mobile = (j['mobile'] as Map<String, dynamic>?) ?? const {};
    return MobileModule(
      appId: j['appId'] as String? ?? '',
      slug: j['slug'] as String? ?? '',
      nameAr: j['nameAr'] as String? ?? '',
      nameEn: j['nameEn'] as String? ?? '',
      status: j['status'] as String? ?? '',
      enabledModules: ((j['enabledModules'] as List?) ?? []).map((e) => e.toString()).toList(),
      screen: mobile['screen'] as String? ?? 'business_dashboard',
      queueKinds: ((mobile['queueKinds'] as List?) ?? []).map((e) => e.toString()).toList(),
    );
  }
}

class LoginResult {
  LoginResult({required this.token, required this.tenantId});
  final String token;
  final String tenantId;
}

Future<LoginResult> login(String email, String password) async {
  final res = await http.post(
    Uri.parse('${AppConfig.apiBaseUrl}${AppConfig.loginPath}'),
    headers: {'Content-Type': 'application/json'},
    body: jsonEncode({'email': email, 'password': password}),
  );
  if (res.statusCode != 200) {
    throw Exception('Login failed (${res.statusCode}): ${res.body}');
  }
  final body = jsonDecode(res.body) as Map<String, dynamic>;
  final tenant = (body['tenant'] as Map<String, dynamic>?) ?? const {};
  return LoginResult(
    token: body['token'] as String,
    tenantId: tenant['id'] as String? ?? '',
  );
}

/// Talks to the EL GOLEA CLOUD sync + mobile-config APIs with the same
/// contract as the web PWA and the Tauri desktop app.
class SyncClient {
  SyncClient(this.token, {this.orgId});

  final String token;
  final String? orgId;

  /// Wave 8X: per-operation failures from the LAST flush (kept queued locally
  /// and surfaced here instead of being silently dropped). Entries:
  /// {clientOpId, kind, status, error}.
  final List<Map<String, String>> lastFailures = [];

  Map<String, String> get _headers => {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer $token',
        if (orgId != null && orgId!.isNotEmpty) 'x-organization-id': orgId!,
      };

  /// Server-authoritative purchased modules for this tenant/session.
  Future<List<MobileModule>> fetchMobileConfig() async {
    final res = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}${AppConfig.mobileConfigPath}'),
      headers: _headers,
    );
    if (res.statusCode != 200) {
      throw Exception('Mobile config failed (${res.statusCode}): ${res.body}');
    }
    final body = jsonDecode(res.body) as Map<String, dynamic>;
    final modules = (body['modules'] as List?) ?? const [];
    return modules.map((m) => MobileModule.fromJson(m as Map<String, dynamic>)).toList();
  }

  /// Drains the local SQLite queue in batches of ≤50 to /api/sync/push.
  ///
  /// Wave 8X: deletion is receipt-driven — only `applied`/`duplicate` ops are
  /// removed locally. `failed` ops STAY queued (visible to the cashier via
  /// [lastFailures] and the pending count) instead of vanishing silently.
  /// If the response is lost in transit the queue is KEPT and the next flush
  /// simply re-pushes — server idempotency turns retries into `duplicate`
  /// receipts, so stock is still deducted exactly once.
  Future<int> flushQueue() async {
    lastFailures.clear();
    final pending = await LocalStore.instance.pending();
    if (pending.isEmpty) return 0;
    var pushed = 0;
    for (var start = 0; start < pending.length; start += AppConfig.syncBatchSize) {
      final batch = pending.skip(start).take(AppConfig.syncBatchSize).toList();
      final res = await http.post(
        Uri.parse('${AppConfig.apiBaseUrl}${AppConfig.syncPushPath}'),
        headers: _headers,
        body: jsonEncode({'operations': batch.map((o) => o.toSyncJson()).toList()}),
      );
      if (res.statusCode == 401 || res.statusCode == 403) {
        throw Exception('Sync unauthorized (${res.statusCode}) — queue kept locally');
      }
      if (res.statusCode != 201 && res.statusCode != 200) {
        throw Exception('Sync push failed (${res.statusCode}) — queue kept locally');
      }
      final decoded = jsonDecode(res.body) as Map<String, dynamic>;
      final receipts = (decoded['receipts'] as List?) ?? const [];
      final byId = <String, Map<String, dynamic>>{};
      for (final r in receipts) {
        if (r is Map<String, dynamic>) {
          byId[(r['clientOpId'] ?? '').toString()] = r;
        }
      }
      final removable = <String>[];
      for (final op in batch) {
        final receipt = byId[op.clientOpId];
        final status = receipt?['status']?.toString() ?? '';
        if (status == 'applied' || status == 'duplicate') {
          removable.add(op.clientOpId);
        } else {
          lastFailures.add({
            'clientOpId': op.clientOpId,
            'kind': op.kind,
            'status': status.isEmpty ? 'unknown' : status,
            'error': receipt?['error']?.toString() ?? 'no receipt returned',
          });
        }
      }
      await LocalStore.instance.remove(removable);
      pushed += removable.length;
    }
    return pushed;
  }
}
