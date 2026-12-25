import 'dart:async';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/local_store.dart';
import 'core/sync_client.dart';
import 'screens/pos_screen.dart';
import 'screens/tuition_screen.dart';

/// EL GOLEA CLOUD — Flutter mobile (Phase 8C, ADR-011).
///
/// One app configured by the PURCHASED program type: after login,
/// GET /api/mobile/config returns this tenant's subscribed modules and the
/// home screen unlocks exactly those screens (POS, tuition, clinic, ...).
/// All operations go through the local SQLite queue → /api/sync/push with
/// source='flutter'; PostgreSQL in the cloud stays the source of truth.
void main() => runApp(const ElGoleaApp());

class ElGoleaApp extends StatelessWidget {
  const ElGoleaApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'EL GOLEA CLOUD',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0F172A), // matches PWA theme-color
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFFC9A227),
          brightness: Brightness.dark,
        ),
        useMaterial3: true,
      ),
      home: const AuthGate(),
    );
  }
}

/// Restores the saved session (SharedPreferences) or shows the login screen.
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _restore();
  }

  Future<void> _restore() async {
    final prefs = await SharedPreferences.getInstance();
    const secure = FlutterSecureStorage();
    var token = await secure.read(key: 'token');
    if (token == null || token.isEmpty) {
      // Wave 8X: one-time migration from plaintext SharedPreferences.
      token = prefs.getString('token');
      if (token != null && token.isNotEmpty) {
        await secure.write(key: 'token', value: token);
        await prefs.remove('token');
      }
    }
    final orgId = prefs.getString('orgId') ?? '';
    if (token == null || token.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    final client = SyncClient(token, orgId: orgId);
    try {
      final modules = await client.fetchMobileConfig();
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => HomeScreen(client: client, modules: modules)),
      );
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return const LoginScreen();
  }
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  // Wave 8X: demo credentials prefill DEBUG builds only — never in release.
  final _email = TextEditingController(text: kDebugMode ? 'retail@nokhba.vip' : '');
  final _password = TextEditingController(text: kDebugMode ? 'vip2026' : '');
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final result = await login(_email.text.trim(), _password.text);
      final prefs = await SharedPreferences.getInstance();
      await const FlutterSecureStorage().write(key: 'token', value: result.token);
      await prefs.setString('orgId', result.tenantId);
      final client = SyncClient(result.token, orgId: result.tenantId);
      final modules = await client.fetchMobileConfig();
      if (!mounted) return;
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => HomeScreen(client: client, modules: modules)),
      );
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('EL GOLEA CLOUD — تسجيل الدخول')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          TextField(
            controller: _email,
            decoration: const InputDecoration(labelText: 'البريد الإلكتروني', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _password,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'كلمة المرور', border: OutlineInputBorder()),
          ),
          const SizedBox(height: 16),
          if (_error != null) ...[
            Text(_error!, style: const TextStyle(color: Colors.redAccent)),
            const SizedBox(height: 12),
          ],
          FilledButton(
            onPressed: _busy ? null : _submit,
            child: Text(_busy ? 'جارٍ الدخول…' : 'دخول'),
          ),
        ],
      ),
    );
  }
}

/// Module-configured home: tiles come from /api/mobile/config, so each
/// customer sees exactly the programs he purchased.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.client, required this.modules});

  final SyncClient client;
  final List<MobileModule> modules;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _pending = 0;
  StreamSubscription<List<ConnectivityResult>>? _connSub;

  @override
  void initState() {
    super.initState();
    _refreshPending();
    // Auto-flush the SQLite queue whenever connectivity returns.
    _connSub = Connectivity().onConnectivityChanged.listen((results) {
      if (results.any((r) => r != ConnectivityResult.none)) {
        _flush();
      }
    });
  }

  @override
  void dispose() {
    _connSub?.cancel();
    super.dispose();
  }

  Future<void> _refreshPending() async {
    final n = await LocalStore.instance.pendingCount();
    if (mounted) setState(() => _pending = n);
  }

  Future<void> _flush() async {
    try {
      await widget.client.flushQueue();
    } catch (_) {
      // Keep the queue; next connectivity event retries (idempotent server).
    }
    await _refreshPending();
  }

  Future<void> _logout() async {
    final prefs = await SharedPreferences.getInstance();
    await const FlutterSecureStorage().delete(key: 'token');
    await prefs.remove('token');
    await prefs.remove('orgId');
    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
    );
  }

  IconData _iconFor(String screen) => switch (screen) {
        'pos_quick_sale' => Icons.point_of_sale,
        'school_tuition' => Icons.school,
        'clinic_agenda' => Icons.medical_services,
        'ai_builder' => Icons.auto_awesome,
        _ => Icons.dashboard,
      };

  void _open(MobileModule module) {
    final client = widget.client;
    switch (module.screen) {
      case 'pos_quick_sale':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => PosQuickSaleScreen(client: client)));
        break;
      case 'school_tuition':
        Navigator.of(context).push(MaterialPageRoute(builder: (_) => TuitionScreen(client: client)));
        break;
      default:
        showDialog<void>(
          context: context,
          builder: (_) => AlertDialog(
            title: Text(module.nameAr),
            content: const Text('هذه الوحدة متاحة للقراءة في نسخة الويب/سطح المكتب حالياً — المزامنة دون اتصال قيد الإضافة.'),
            actions: [
              TextButton(onPressed: () => Navigator.pop(context), child: const Text('حسناً')),
            ],
          ),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('EL GOLEA CLOUD'),
        actions: [
          IconButton(
            tooltip: 'مزامنة الآن ($_pending معلقة)',
            onPressed: _flush,
            icon: const Icon(Icons.sync),
          ),
          IconButton(tooltip: 'خروج', onPressed: _logout, icon: const Icon(Icons.logout)),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'وحداتك المشتراة (${widget.modules.length}) · معلقة على الجهاز: $_pending',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 12),
          ...widget.modules.map(
            (m) => Card(
              child: ListTile(
                leading: Icon(_iconFor(m.screen)),
                title: Text(m.nameAr),
                subtitle: Text('${m.screen} · ${m.status}'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _open(m),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
