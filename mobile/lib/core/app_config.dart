import 'package:flutter/foundation.dart';

/// EL GOLEA CLOUD — Phase 8C: Flutter mobile configuration constants.
///
/// One app, configured per purchased module: after login the app fetches
/// GET /api/mobile/config and only unlocks the screens the tenant actually
/// subscribed to (POS quick-sale, school tuition, clinic agenda, ...).
class AppConfig {
  AppConfig._();

  /// API origin. Override per flavor:
  ///   flutter run --dart-define=API_BASE_URL=https://api.elgoleacloud.dz
  /// Default targets the Android emulator loopback (10.0.2.2 → host :3000);
  /// on a real device pass your LAN IP or the production HTTPS origin.
  static const String _rawApiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  /// Wave 8X: release builds MUST talk HTTPS (loopback/emulator excepted) —
  /// a plain-http production origin would expose bearer tokens on the wire.
  static String get apiBaseUrl {
    final value = _rawApiBaseUrl;
    if (!kDebugMode && value.startsWith('http://') && !_isLoopbackHost(value)) {
      throw StateError('API_BASE_URL must use https:// in release builds (got $value)');
    }
    return value;
  }

  static bool _isLoopbackHost(String url) {
    final host = Uri.tryParse(url)?.host ?? '';
    return host == 'localhost' || host == '127.0.0.1' || host == '10.0.2.2' || host == '::1';
  }

  /// Origin stamp sent with every sync operation. The server whitelists
  /// 'flutter' and sanitizes anything else to 'api' (see ADR-010/011).
  static const String source = 'flutter';

  static const String loginPath = '/api/auth/login';
  static const String mobileConfigPath = '/api/mobile/config';
  static const String syncPushPath = '/api/sync/push';
  static const String syncStatusPath = '/api/sync/status';

  /// Server accepts 1..50 operations per push (same contract as PWA/desktop).
  static const int syncBatchSize = 50;

  static const String kindMarketQuickSale = 'market_quick_sale';
  static const String kindSchoolTuition = 'school_tuition';
}
