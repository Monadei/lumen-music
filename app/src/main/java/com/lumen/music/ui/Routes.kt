package com.lumen.music.ui

object Routes {
    const val HOME = "home"
    const val SEARCH = "search"
    const val LIBRARY = "library"
    const val EXPLORE = "explore"
    const val PLAYER = "player"
    const val SETTINGS = "settings"
    const val PLAYLIST = "playlist/{playlistId}"

    fun playlist(id: Long): String = "playlist/$id"
}
