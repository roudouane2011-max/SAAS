/// Offline fallback mirror of the server module map (ADR-011).
///
/// The SERVER is authoritative: after login the app fetches
/// GET /api/mobile/config, which returns only the modules the tenant actually
/// purchased, each with its mobile screen + queueable sync kinds. This static
/// map only shapes placeholder UI before the first config fetch succeeds.
class ModuleMap {
  ModuleMap._();

  static const Map<String, ({String screen, List<String> queueKinds})> fallback = {
    'app-pos-saas': (screen: 'pos_quick_sale', queueKinds: ['market_quick_sale']),
    'app-school-saas': (screen: 'school_tuition', queueKinds: ['school_tuition']),
    'app-booking-saas': (screen: 'clinic_agenda', queueKinds: <String>[]),
    'app-bizflow': (screen: 'business_dashboard', queueKinds: <String>[]),
    'app-ai-builder': (screen: 'ai_builder', queueKinds: <String>[]),
  };
}
