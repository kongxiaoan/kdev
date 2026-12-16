/// Presentation layer: everything the home screen shows, as one value.
/// Only `HomeViewModel` can change it.
struct HomeUiState: Equatable {
    var isLoading = false
    var tips: [Tip] = []
    var error: String?
}
