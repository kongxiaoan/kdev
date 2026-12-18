package __KDEV_APP_ID__.features.home.domain

/**
 * Business rule for the home screen: tips without a body are hidden and the rest are sorted by title.
 * It holds a rule, so it is a UseCase (tier T3); the ViewModel calls it instead of the repository.
 */
class GetTipsUseCase(private val tipRepository: TipRepository) {
    suspend operator fun invoke(): List<Tip> =
        tipRepository.getTips()
            .filter { it.body.isNotBlank() }
            .sortedBy { it.title.lowercase() }
}
