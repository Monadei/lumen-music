package com.lumen.music.ui.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.lumen.music.domain.model.PlaylistSummary
import com.lumen.music.domain.model.Track
import com.lumen.music.ui.theme.LumenMuted
import com.lumen.music.ui.theme.LumenText

@Composable
fun PlaylistPickerDialog(
    track: Track,
    playlists: List<PlaylistSummary>,
    onDismiss: () -> Unit,
    onPick: (Long) -> Unit
) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Добавить в плейлист") },
        text = {
            Column {
                Text(
                    text = track.title,
                    style = MaterialTheme.typography.titleMedium,
                    color = LumenText,
                    maxLines = 2
                )
                Spacer(Modifier.height(8.dp))
                if (playlists.isEmpty()) {
                    Text(
                        "Сначала создайте плейлист в библиотеке.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = LumenMuted
                    )
                } else {
                    LazyColumn(modifier = Modifier.heightIn(max = 340.dp)) {
                        items(playlists, key = { it.id }) { playlist ->
                            Text(
                                text = playlist.name,
                                style = MaterialTheme.typography.bodyLarge,
                                color = LumenText,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable { onPick(playlist.id) }
                                    .padding(vertical = 13.dp)
                            )
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("Закрыть") }
        }
    )
}
