package com.lumen.local

import android.content.Context
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.BaseAdapter
import android.widget.ImageView
import android.widget.TextView

data class LibraryRow(
    val track: Track,
    val title: String,
    val subtitle: String,
    val durationMs: Long,
)

class TrackAdapter(
    private val context: Context,
    private val rows: MutableList<LibraryRow>,
    private val onPick: (Track) -> Unit,
) : BaseAdapter() {

    fun submit(items: List<LibraryRow>) {
        rows.clear()
        rows.addAll(items)
        notifyDataSetChanged()
    }

    override fun getCount(): Int = rows.size

    override fun getItem(position: Int): LibraryRow = rows[position]

    override fun getItemId(position: Int): Long = rows[position].track.uri.hashCode().toLong()

    override fun getView(position: Int, convertView: View?, parent: ViewGroup?): View {
        val view = convertView ?: LayoutInflater.from(context).inflate(R.layout.row_track, parent, false)
        val row = rows[position]
        view.findViewById<TextView>(R.id.rowTitle).text = row.title
        view.findViewById<TextView>(R.id.rowArtist).text = row.subtitle
        view.findViewById<TextView>(R.id.rowDuration).text = formatTime(row.durationMs)
        val art = view.findViewById<ImageView>(R.id.rowArt)
        art.setImageBitmap(LibraryStore.artwork(context, row.track) ?: LibraryStore.placeholder(row.track))
        view.setOnClickListener { onPick(row.track) }
        return view
    }

    private fun formatTime(ms: Long): String {
        val total = (ms / 1000).toInt()
        return "%d:%02d".format(total / 60, total % 60)
    }
}
